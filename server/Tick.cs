using SpacetimeDB;

public static partial class Module
{
    public const int TickMillis = 200;
    const long FxLifetimeMicros = 2_500_000;

    [Reducer]
    public static void WorldTick(ReducerContext ctx, TickSchedule _schedule)
    {
        if (ctx.Sender != ctx.Identity) throw new Exception("The world turns on its own.");

        // Nobody here: the world sleeps. Ticking an empty world spent ~80 TeV an hour on Maincloud
        // (most of it reading all the monsters), so the tick cancels itself and ClientConnected
        // restarts it. A sleeping database also lets Maincloud pause it after a week of quiet.
        bool anyoneOnline = false;
        foreach (var p in ctx.Db.player.Iter())
            if (p.Online) { anyoneOnline = true; break; }
        if (!anyoneOnline)
        {
            var schedules = new List<TickSchedule>(ctx.Db.tick_schedule.Iter());
            foreach (var s in schedules) ctx.Db.tick_schedule.ScheduledId.Delete(s.ScheduledId);
            var fx = new List<Fx>(ctx.Db.fx.Iter());
            foreach (var f in fx) ctx.Db.fx.Id.Delete(f.Id);
            Log.Info("Nobody online: the world sleeps.");
            return;
        }

        var clock = ctx.Db.world_clock.Id.Find(0) ?? ctx.Db.world_clock.Insert(new WorldClock { Id = 0 });
        clock.Ticks++;
        ctx.Db.world_clock.Id.Update(clock);
        ulong tick = clock.Ticks;
        long now = ctx.Timestamp.MicrosecondsSinceUnixEpoch;

        var cfg = Config(ctx);

        var monsters = new List<Monster>(ctx.Db.monster.Iter());
        var occupied = new HashSet<long>();
        foreach (var m in monsters) occupied.Add(Key(m.X, m.Y));

        // Offline players are invisible but still stand somewhere: keep monsters off their tile so
        // nobody logs back in inside a monster.
        var players = new List<Player>();
        foreach (var p in ctx.Db.player.Iter())
        {
            if (p.Online) players.Add(p);
            else occupied.Add(Key(p.X, p.Y));
        }

        // Monsters only think when someone is around to see it — keeps bandwidth and CPU proportional to players.
        if (players.Count > 0)
        {
            foreach (var m in monsters)
            {
                var def = Def(m);
                int nearest = int.MaxValue;
                foreach (var p in players)
                {
                    int d = Math.Abs(p.X - m.X) + Math.Abs(p.Y - m.Y);
                    if (d < nearest) nearest = d;
                }
                if (nearest > MonsterWakeRadius) continue;
                ulong period = (ulong)(nearest <= def.Aggro ? def.ActTicks : def.ActTicks * 2);
                if ((tick + m.Id) % period != 0) continue;
                MonsterAct(ctx, cfg, m, occupied, players, now);
            }
        }

        // Keep the population up.
        if (monsters.Count < MonsterTarget && tick % 3 == 0)
            TrySpawnMonster(ctx, cfg, occupied, players);

        // Natural regeneration — much faster inside town.
        foreach (var p in players)
        {
            if (p.Hp <= 0 || p.Hp >= p.MaxHp) continue;
            bool safe = InSafeZone(cfg, p.X, p.Y);
            if (!safe && now - p.LastHurtMicros < 6_000_000) continue;
            if (tick % (ulong)(safe ? 2 : 8) != 0) continue;
            p.Hp = Math.Min(p.MaxHp, p.Hp + 1 + p.MaxHp / 30);
            ctx.Db.player.Identity.Update(p);
        }

        if (tick % 5 == 0)
        {
            var stale = new List<ulong>();
            foreach (var f in ctx.Db.fx.Iter())
                if (now - f.At.MicrosecondsSinceUnixEpoch > FxLifetimeMicros) stale.Add(f.Id);
            foreach (var id in stale) ctx.Db.fx.Id.Delete(id);
        }
    }
}
