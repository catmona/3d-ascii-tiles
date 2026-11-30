using SpacetimeDB;

public static partial class Module
{
    /// <summary>Must stay in sync with ENEMIES in src/data/entities.ts (checked by tests/parity.test.ts).</summary>
    public enum MonsterKind : byte
    {
        Rat,
        Slime,
        Bat,
        Goblin,
        Wolf,
        Skeleton,
        Troll,
    }

    /// <summary>ActTicks: the monster acts once every N world ticks while hunting (twice as slow while idle).</summary>
    public record MonsterDef(string Name, int Hp, int Damage, int Xp, int GoldMin, int GoldMax, int ActTicks, int Aggro, double HitChance);

    public static readonly MonsterDef[] MonsterDefs =
    {
        new("rat", 5, 1, 2, 0, 1, 2, 5, 0.70),
        new("slime", 9, 1, 3, 1, 2, 5, 4, 0.80),
        new("bat", 6, 2, 4, 0, 2, 2, 7, 0.55),
        new("goblin", 13, 2, 7, 2, 5, 3, 7, 0.75),
        new("wolf", 15, 3, 9, 1, 3, 2, 9, 0.75),
        new("skeleton", 22, 4, 15, 4, 9, 3, 7, 0.80),
        new("troll", 48, 7, 45, 12, 28, 4, 6, 0.85),
    };

    public const int MonsterTarget = 400;
    public const int MonsterWakeRadius = 28;

    public static MonsterDef Def(Monster m) => MonsterDefs[Math.Clamp(m.Kind, (byte)0, (byte)(MonsterDefs.Length - 1))];

    /// <summary>Picks a monster kind appropriate for the distance from spawn and the terrain.</summary>
    static MonsterKind PickKind(ReducerContext ctx, WorldConfig cfg, int x, int y)
    {
        double d = Math.Sqrt(Math.Pow(x - cfg.SpawnX, 2) + Math.Pow(y - cfg.SpawnY, 2));
        double r = ctx.Rng.NextDouble();
        if (d < 40) return r < 0.55 ? MonsterKind.Rat : r < 0.9 ? MonsterKind.Slime : MonsterKind.Bat;
        if (d < 75)
        {
            return r < 0.15 ? MonsterKind.Slime : r < 0.35 ? MonsterKind.Bat : r < 0.75 ? MonsterKind.Goblin : MonsterKind.Wolf;
        }
        if (r < 0.06) return MonsterKind.Troll;
        return r < 0.25 ? MonsterKind.Goblin : r < 0.45 ? MonsterKind.Wolf : r < 0.55 ? MonsterKind.Bat : MonsterKind.Skeleton;
    }

    public static bool TrySpawnMonster(ReducerContext ctx, WorldConfig cfg, HashSet<long> occupied, List<Player> players)
    {
        for (int attempt = 0; attempt < 12; attempt++)
        {
            int x = ctx.Rng.Next(Math.Max(2, cfg.SpawnX - MonsterRange), Math.Min(WorldWidth - 2, cfg.SpawnX + MonsterRange));
            int y = ctx.Rng.Next(Math.Max(2, cfg.SpawnY - MonsterRange), Math.Min(WorldHeight - 2, cfg.SpawnY + MonsterRange));
            if (Math.Max(Math.Abs(x - cfg.SpawnX), Math.Abs(y - cfg.SpawnY)) <= cfg.SafeRadius + 6) continue;
            // `occupied` only holds the monsters near players (and offline players), so ask the index too.
            if (occupied.Contains(Key(x, y)) || MonsterAt(ctx, x, y)) continue;
            bool nearPlayer = false;
            foreach (var p in players)
                if (Math.Abs(p.X - x) + Math.Abs(p.Y - y) < 14) { nearPlayer = true; break; }
            if (nearPlayer) continue;

            var kind = PickKind(ctx, cfg, x, y);
            var def = MonsterDefs[(int)kind];
            ctx.Db.monster.Insert(new Monster
            {
                Kind = (byte)kind,
                X = x,
                Y = y,
                HomeX = x,
                HomeY = y,
                Hp = def.Hp,
                MaxHp = def.Hp,
            });
            occupied.Add(Key(x, y));
            return true;
        }
        return false;
    }

    public static long Key(int x, int y) => ((long)y << 20) | (uint)x;

    /// <summary>Whether a monster stands on (x, y): one index seek, about one row read.</summary>
    static bool MonsterAt(ReducerContext ctx, int x, int y)
    {
        foreach (var m in ctx.Db.monster.X.Filter(x))
            if (m.Y == y) return true;
        return false;
    }

    static readonly int[] DX = { 0, 1, 0, -1 };
    static readonly int[] DY = { -1, 0, 1, 0 };

    /// <summary>Runs one monster's turn: attack an adjacent player, chase one in range, or wander.</summary>
    public static void MonsterAct(ReducerContext ctx, WorldConfig cfg, Monster m, HashSet<long> occupied, List<Player> players, long now)
    {
        var def = Def(m);

        // Nearest living player outside the safe zone.
        Player? target = null;
        int best = int.MaxValue;
        foreach (var p in players)
        {
            if (p.Hp <= 0 || InSafeZone(cfg, p.X, p.Y)) continue;
            int d = Math.Abs(p.X - m.X) + Math.Abs(p.Y - m.Y);
            if (d <= def.Aggro && d < best) { best = d; target = p; }
        }

        if (target is not null && best <= 1)
        {
            MonsterAttack(ctx, m, target, now);
            return;
        }

        int sdx = 0, sdy = 0;
        if (target is not null)
        {
            int ddx = target.X - m.X, ddy = target.Y - m.Y;
            // Bats flutter erratically even while hunting.
            if (m.Kind == (byte)MonsterKind.Bat && ctx.Rng.NextDouble() < 0.35)
            {
                int dir = ctx.Rng.Next(4); sdx = DX[dir]; sdy = DY[dir];
            }
            else if (Math.Abs(ddx) >= Math.Abs(ddy))
            {
                sdx = Math.Sign(ddx);
                if (!CanMonsterEnter(cfg, occupied, m.X + sdx, m.Y)) { sdx = 0; sdy = Math.Sign(ddy); }
            }
            else
            {
                sdy = Math.Sign(ddy);
                if (!CanMonsterEnter(cfg, occupied, m.X, m.Y + sdy)) { sdy = 0; sdx = Math.Sign(ddx); }
            }
        }
        else
        {
            int homeDist = Math.Abs(m.HomeX - m.X) + Math.Abs(m.HomeY - m.Y);
            if (homeDist > 10 && ctx.Rng.NextDouble() < 0.6)
            {
                if (Math.Abs(m.HomeX - m.X) > Math.Abs(m.HomeY - m.Y)) sdx = Math.Sign(m.HomeX - m.X);
                else sdy = Math.Sign(m.HomeY - m.Y);
            }
            else if (ctx.Rng.NextDouble() < 0.45)
            {
                int dir = ctx.Rng.Next(4); sdx = DX[dir]; sdy = DY[dir];
            }
        }

        if ((sdx != 0 || sdy != 0) && CanMonsterEnter(cfg, occupied, m.X + sdx, m.Y + sdy)
            && !PlayerAt(players, m.X + sdx, m.Y + sdy))
        {
            occupied.Remove(Key(m.X, m.Y));
            m.X += sdx;
            m.Y += sdy;
            occupied.Add(Key(m.X, m.Y));
            ctx.Db.monster.Id.Update(m);
        }
    }

    static bool PlayerAt(List<Player> players, int x, int y)
    {
        foreach (var p in players) if (p.X == x && p.Y == y) return true;
        return false;
    }

    static bool CanMonsterEnter(WorldConfig cfg, HashSet<long> occupied, int x, int y)
    {
        if (!InBounds(x, y)) return false;
        if (InSafeZone(cfg, x, y)) return false;
        return !occupied.Contains(Key(x, y));
    }
}
