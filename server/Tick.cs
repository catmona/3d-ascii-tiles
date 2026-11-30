using SpacetimeDB;

public static partial class Module
{
    public const int TickMillis = 200;
    const long FxLifetimeMicros = 2_500_000;

    [Reducer]
    public static void WorldTick(ReducerContext ctx, TickSchedule _schedule)
    {
        if (ctx.Sender != ctx.Identity) throw new Exception("The world turns on its own.");

        // One pass over the players: who is online, and where the offline ones stand. Offline
        // players are invisible but still stand somewhere: keep monsters off their tile so nobody
        // logs back in inside a monster.
        var players = new List<Player>();
        var occupied = new HashSet<long>();
        foreach (var p in ctx.Db.player.Iter())
        {
            if (p.Online) players.Add(p);
            else occupied.Add(Key(p.X, p.Y));
        }

        // Nobody here: the world sleeps. Ticking an empty world spent ~80 TeV an hour on Maincloud
        // (most of it reading all the monsters), so the tick cancels itself and ClientConnected
        // restarts it. A sleeping database also lets Maincloud pause it after a week of quiet.
        if (players.Count == 0)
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

        // Monsters only think when someone is around to see it, so only the monsters near a player
        // are read: the x index gives the columns within reach of the players (overlapping bands
        // merged, so each row is read once), and a y check trims them to the players' boxes. A
        // box is one tile wider than the wake radius, so `occupied` holds every monster an awake
        // monster could step into. Reading all 400 rows every tick was most of the tick's cost.
        var monsters = new List<Monster>();
        int reach = MonsterWakeRadius + 1;
        players.Sort((a, b) => a.X.CompareTo(b.X));
        for (int i = 0; i < players.Count;)
        {
            int lo = players[i].X - reach, hi = players[i].X + reach, j = i + 1;
            while (j < players.Count && players[j].X - reach <= hi + 1) hi = Math.Max(hi, players[j++].X + reach);
            foreach (var m in ctx.Db.monster.X.Filter((lo, hi)))
            {
                bool near = false;
                for (int k = i; k < j && !near; k++) near = Math.Abs(m.Y - players[k].Y) <= reach && Math.Abs(m.X - players[k].X) <= reach;
                if (!near) continue;
                monsters.Add(m);
                occupied.Add(Key(m.X, m.Y));
            }
            i = j;
        }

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

        // Keep the population up. The row count comes from the table itself, not a scan.
        if (ctx.Db.monster.Count < MonsterTarget && tick % 3 == 0)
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

        // The world director: a pass once a minute of online time (cheap check most ticks).
        MaybeDirectorPass(ctx, tick, players, now);

        if (tick % 5 == 0)
        {
            var stale = new List<ulong>();
            foreach (var f in ctx.Db.fx.Iter())
                if (now - f.At.MicrosecondsSinceUnixEpoch > FxLifetimeMicros) stale.Add(f.Id);
            foreach (var id in stale) ctx.Db.fx.Id.Delete(id);
        }
    }
}
