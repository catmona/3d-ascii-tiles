using SpacetimeDB;

public static partial class Module
{
    public const int BaseMaxHp = 20;

    public static int XpForNextLevel(int level) => 10 + level * level * 6;

    public static void SpawnFx(ReducerContext ctx, FxKind kind, int x, int y, string text, Identity? source = null)
    {
        ctx.Db.fx.Insert(new Fx
        {
            Kind = (byte)kind,
            X = x,
            Y = y,
            Text = text,
            Source = source?.ToString() ?? "",
            At = ctx.Timestamp,
        });
    }

    public static int PlayerDamage(ReducerContext ctx, Player p, out bool crit)
    {
        int dmg = 2 + p.Level + ctx.Rng.Next(0, 3);
        crit = ctx.Rng.NextDouble() < 0.12;
        return crit ? dmg * 2 : dmg;
    }

    /// <summary>Player hits a monster (one target of a sweep). Caller persists the player.</summary>
    public static void PlayerAttack(ReducerContext ctx, Player p, Monster m)
    {
        if (ctx.Rng.NextDouble() < 0.1)
        {
            SpawnFx(ctx, FxKind.Miss, m.X, m.Y, "miss", p.Identity);
            return;
        }

        int dmg = PlayerDamage(ctx, p, out bool crit);
        m.Hp -= dmg;
        SpawnFx(ctx, FxKind.HitMonster, m.X, m.Y, crit ? $"{dmg}!" : dmg.ToString(), p.Identity);

        if (m.Hp > 0)
        {
            ctx.Db.monster.Id.Update(m);
            return;
        }

        // Kill.
        var def = Def(m);
        ctx.Db.monster.Id.Delete(m.Id);
        TallyKill(ctx, m.X, m.Y);
        SpawnFx(ctx, FxKind.Death, m.X, m.Y, def.Name, p.Identity);
        p.Kills++;

        int gold = ctx.Rng.Next(def.GoldMin, def.GoldMax + 1);
        if (gold > 0)
        {
            p.Gold += gold;
            SpawnFx(ctx, FxKind.Loot, p.X, p.Y, $"+{gold}g", p.Identity);
        }
        if (ctx.Rng.NextDouble() < 0.12 + (m.Kind >= (byte)MonsterKind.Skeleton ? 0.25 : 0))
        {
            p.Potions++;
            SpawnFx(ctx, FxKind.Loot, p.X, p.Y, "+potion", p.Identity);
        }
        GainXp(ctx, p, def.Xp);

        if (m.Kind == (byte)MonsterKind.Troll)
            SystemMessage(ctx, $"{p.Name} has slain a troll!");
    }

    public static void GainXp(ReducerContext ctx, Player p, int xp)
    {
        p.Xp += xp;
        SpawnFx(ctx, FxKind.Xp, p.X, p.Y, $"+{xp}xp", p.Identity);
        while (p.Xp >= XpForNextLevel(p.Level))
        {
            p.Xp -= XpForNextLevel(p.Level);
            p.Level++;
            p.MaxHp += 5;
            p.Hp = p.MaxHp;
            SpawnFx(ctx, FxKind.LevelUp, p.X, p.Y, $"LEVEL {p.Level}", p.Identity);
            SystemMessage(ctx, $"{p.Name} reached level {p.Level}!");
        }
    }

    /// <summary>Monster hits an adjacent player.</summary>
    public static void MonsterAttack(ReducerContext ctx, Monster m, Player p, long now)
    {
        var def = Def(m);
        if (ctx.Rng.NextDouble() > def.HitChance)
        {
            SpawnFx(ctx, FxKind.Miss, p.X, p.Y, "miss");
            return;
        }
        int dmg = Math.Max(1, def.Damage + ctx.Rng.Next(-1, 2));
        p.Hp -= dmg;
        p.LastHurtMicros = now;
        SpawnFx(ctx, FxKind.HitPlayer, p.X, p.Y, $"-{dmg}");

        if (p.Hp <= 0) KillPlayer(ctx, p, $"a {def.Name}");
        ctx.Db.player.Identity.Update(p);
    }

    /// <summary>Respawns the player at the shrine. Caller must persist the row.</summary>
    public static void KillPlayer(ReducerContext ctx, Player p, string killer)
    {
        var cfg = Config(ctx);
        TallyDeath(ctx, p.X, p.Y);
        SpawnFx(ctx, FxKind.Death, p.X, p.Y, p.Name);
        int lost = p.Gold / 2;
        p.Gold -= lost;
        p.Deaths++;
        p.Hp = p.MaxHp;
        var (sx, sy) = SpawnPoint(ctx, cfg);
        WarpTo(ctx, p, sx, sy);
        SystemMessage(ctx, lost > 0
            ? $"{p.Name} was slain by {killer} and dropped {lost} gold."
            : $"{p.Name} was slain by {killer}.");
    }
}
