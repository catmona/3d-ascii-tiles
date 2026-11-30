using SpacetimeDB;

public static partial class Module
{
    /// <summary>Sustained pace: one step per 130ms (the client sends one per 140ms).</summary>
    const long MoveIntervalMicros = 130_000;
    /// <summary>How far ahead of the sustained pace a burst may run — absorbs network jitter / TCP bunching without raising the top speed.</summary>
    const long MoveBurstMicros = 2 * MoveIntervalMicros;
    const long ActionIntervalMicros = 260_000; // attack cooldown

    /// <summary>
    /// Rate limit for steps (GCRA). <see cref="Player.LastMoveMicros"/> holds the theoretical time the
    /// next step is due; a step is allowed while that is at most <see cref="MoveBurstMicros"/> in the future.
    /// </summary>
    static bool TryTakeStep(Player p, long now)
    {
        long due = Math.Max(p.LastMoveMicros, now);
        if (due - now > MoveBurstMicros) return false;
        p.LastMoveMicros = due + MoveIntervalMicros;
        return true;
    }

    // ───────────────────────────── lifecycle ─────────────────────────────

    [Reducer(ReducerKind.Init)]
    public static void Init(ReducerContext ctx)
    {
        uint seed = (uint)ctx.Rng.Next();
        ctx.Db.world_config.Insert(new WorldConfig
        {
            Id = 0,
            Width = WorldWidth,
            Height = WorldHeight,
            Seed = seed,
            SpawnX = WorldWidth / 2,
            SpawnY = WorldHeight / 2,
            SafeRadius = SafeRadius,
            CreatedAt = ctx.Timestamp,
        });
        ctx.Db.world_clock.Insert(new WorldClock { Id = 0, Ticks = 0 });

        var cfg = Config(ctx);
        var occupied = new HashSet<long>();
        var none = new List<Player>();
        for (int i = 0; i < MonsterTarget; i++) TrySpawnMonster(ctx, cfg, occupied, none);

        ctx.Db.tick_schedule.Insert(new TickSchedule
        {
            ScheduledAt = new ScheduleAt.Interval(TimeSpan.FromMilliseconds(TickMillis)),
        });
        Log.Info($"World created with map seed {seed}");
    }

    [Reducer(ReducerKind.ClientConnected)]
    public static void ClientConnected(ReducerContext ctx)
    {
        var cfg = Config(ctx);
        var p = ctx.Db.player.Identity.Find(ctx.Sender);
        if (p is not null)
        {
            bool was = p.Online;
            p.Online = true;
            p.LastSeen = ctx.Timestamp;
            ctx.Db.player.Identity.Update(p);
            if (!was) SystemMessage(ctx, $"{p.Name} has returned.");
            return;
        }

        var (x, y) = SpawnPoint(ctx, cfg);
        string hex = ctx.Sender.ToString().ToLowerInvariant();
        string name = UniqueName(ctx, $"wanderer-{hex.Substring(hex.Length - 4)}");
        ctx.Db.player.Insert(new Player
        {
            Identity = ctx.Sender,
            Name = name,
            Color = RandomColor(ctx),
            Online = true,
            X = x,
            Y = y,
            Facing = 2,
            Hp = BaseMaxHp,
            MaxHp = BaseMaxHp,
            Level = 1,
            Potions = 2,
            LastSeen = ctx.Timestamp,
            CreatedAt = ctx.Timestamp,
        });
        SystemMessage(ctx, $"{name} has entered the world for the first time.");
    }

    [Reducer(ReducerKind.ClientDisconnected)]
    public static void ClientDisconnected(ReducerContext ctx)
    {
        var p = ctx.Db.player.Identity.Find(ctx.Sender);
        if (p is null || !p.Online) return;
        p.Online = false;
        p.LastSeen = ctx.Timestamp;
        ctx.Db.player.Identity.Update(p);
        SystemMessage(ctx, $"{p.Name} has left.");
    }

    public static (int, int) SpawnPoint(ReducerContext ctx, WorldConfig cfg) =>
        (cfg.SpawnX + ctx.Rng.Next(-3, 4), cfg.SpawnY + ctx.Rng.Next(-3, 4));

    static readonly string[] Palette =
    {
        "#ff6b6b", "#ffa94d", "#ffd43b", "#a9e34b", "#69db7c", "#38d9a9",
        "#3bc9db", "#4dabf7", "#748ffc", "#9775fa", "#da77f2", "#f783ac",
    };

    static string RandomColor(ReducerContext ctx) => Palette[ctx.Rng.Next(Palette.Length)];

    static Player Me(ReducerContext ctx) =>
        ctx.Db.player.Identity.Find(ctx.Sender) ?? throw new Exception("You are not in the world.");

    // ───────────────────────────── identity ─────────────────────────────

    public static string ValidateName(string name)
    {
        name = (name ?? "").Trim();
        if (name.Length < 2 || name.Length > 16) throw new Exception("Names must be 2–16 characters.");
        foreach (char c in name)
            if (!(char.IsLetterOrDigit(c) || c == '_' || c == '-'))
                throw new Exception("Names may only contain letters, digits, '_' and '-'.");
        return name;
    }

    static bool NameTaken(ReducerContext ctx, string name, Identity except)
    {
        foreach (var other in ctx.Db.player.Iter())
            if (other.Identity != except && string.Equals(other.Name, name, StringComparison.OrdinalIgnoreCase))
                return true;
        return false;
    }

    static string UniqueName(ReducerContext ctx, string baseName)
    {
        string name = baseName;
        for (int i = 2; NameTaken(ctx, name, ctx.Sender); i++) name = $"{baseName}{i}";
        return name;
    }

    [Reducer]
    public static void SetName(ReducerContext ctx, string name)
    {
        name = ValidateName(name);
        var p = Me(ctx);
        if (p.Name == name) return;
        if (NameTaken(ctx, name, ctx.Sender)) throw new Exception($"The name '{name}' is taken.");
        string old = p.Name;
        p.Name = name;
        ctx.Db.player.Identity.Update(p);
        SystemMessage(ctx, $"{old} is now known as {name}.");
    }

    [Reducer]
    public static void SetColor(ReducerContext ctx, string color)
    {
        color = (color ?? "").Trim().ToLowerInvariant();
        if (color.Length != 7 || color[0] != '#' || !int.TryParse(color.AsSpan(1), System.Globalization.NumberStyles.HexNumber, null, out int rgb))
            throw new Exception("Colors look like #ff8800.");
        int r = (rgb >> 16) & 255, g = (rgb >> 8) & 255, b = rgb & 255;
        if (r * 0.299 + g * 0.587 + b * 0.114 < 70) throw new Exception("That color is too dark to see at night.");
        var p = Me(ctx);
        p.Color = color;
        ctx.Db.player.Identity.Update(p);
    }

    // ───────────────────────────── movement ─────────────────────────────

    /// <summary>
    /// One cardinal step. Bumping into a monster attacks it.
    /// <paramref name="seq"/> is echoed into <see cref="Player.MoveSeq"/> so the client can reconcile its prediction.
    /// </summary>
    [Reducer]
    public static void Move(ReducerContext ctx, int dx, int dy, uint seq)
    {
        var p = Me(ctx);
        long now = ctx.Timestamp.MicrosecondsSinceUnixEpoch;
        p.MoveSeq = seq;

        if (Math.Abs(dx) + Math.Abs(dy) != 1 || p.Hp <= 0)
        {
            ctx.Db.player.Identity.Update(p);
            return;
        }

        p.Facing = (byte)(dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3);
        int nx = p.X + dx, ny = p.Y + dy;

        Monster? monster = null;
        foreach (var m in ctx.Db.monster.Iter())
            if (m.X == nx && m.Y == ny) { monster = m; break; }

        if (monster is not null)
        {
            // Monsters can't fight back into the safe zone, so you can't fight out of it either.
            if (now - p.LastActionMicros >= ActionIntervalMicros && !InSafeZone(Config(ctx), p.X, p.Y))
            {
                p.LastActionMicros = now;
                PlayerAttack(ctx, p, monster);
            }
            ctx.Db.player.Identity.Update(p);
            return;
        }

        if (InBounds(nx, ny) && TryTakeStep(p, now))
        {
            p.X = nx;
            p.Y = ny;
        }
        ctx.Db.player.Identity.Update(p);
    }

    // ───────────────────────────── items ─────────────────────────────

    [Reducer]
    public static void DrinkPotion(ReducerContext ctx)
    {
        var p = Me(ctx);
        if (p.Potions <= 0) throw new Exception("You have no potions.");
        if (p.Hp >= p.MaxHp) throw new Exception("You're already at full health.");
        p.Potions--;
        int heal = Math.Min(p.MaxHp - p.Hp, 10 + p.MaxHp / 4);
        p.Hp += heal;
        SpawnFx(ctx, FxKind.Heal, p.X, p.Y, $"+{heal}", p.Identity);
        ctx.Db.player.Identity.Update(p);
    }
}
