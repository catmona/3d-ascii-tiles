using SpacetimeDB;

public static partial class Module
{
    /// <summary>Top speed in tiles per second (the client sprints at up to 45).</summary>
    const float MaxSpeed = 48f;
    /// <summary>Seconds of travel a player may bank — absorbs network jitter without raising the top speed.</summary>
    const float BurstSeconds = 0.6f;
    /// <summary>How far a sweep reaches (the client draws it at 2.4; the rest is slack for lag).</summary>
    const float SweepReach = 2.8f;
    /// <summary>A sweep covers 220°: everything up to 110° either side of where it's aimed.</summary>
    const float SweepHalfAngleCos = -0.342f;
    const long ActionIntervalMicros = 220_000; // sweep cooldown

    // ───────────────────────────── lifecycle ─────────────────────────────

    [Reducer(ReducerKind.Init)]
    public static void Init(ReducerContext ctx)
    {
        ctx.Db.world_config.Insert(new WorldConfig
        {
            Id = 0,
            Width = WorldWidth,
            Height = WorldHeight,
            Seed = WorldSeed,
            SpawnX = WorldSpawnX,
            SpawnY = WorldSpawnY,
            SafeRadius = SafeRadius,
            CreatedAt = ctx.Timestamp,
        });
        ctx.Db.world_clock.Insert(new WorldClock { Id = 0, Ticks = 0 });

        var cfg = Config(ctx);
        var occupied = new HashSet<long>();
        var none = new List<Player>();
        for (int i = 0; i < MonsterTarget; i++) TrySpawnMonster(ctx, cfg, occupied, none);

        WakeWorld(ctx);
        Log.Info($"World created with map seed {WorldSeed}");
    }

    /// <summary>Start the world tick if it isn't running (it stops itself when nobody is online).</summary>
    static void WakeWorld(ReducerContext ctx)
    {
        foreach (var _ in ctx.Db.tick_schedule.Iter()) return;
        ctx.Db.tick_schedule.Insert(new TickSchedule
        {
            ScheduledAt = new ScheduleAt.Interval(TimeSpan.FromMilliseconds(TickMillis)),
        });
        Log.Info("Someone arrived: the world wakes.");
    }

    [Reducer(ReducerKind.ClientConnected)]
    public static void ClientConnected(ReducerContext ctx)
    {
        WakeWorld(ctx);
        var cfg = SyncWorldConfig(ctx);
        var p = ctx.Db.player.Identity.Find(ctx.Sender);
        if (p is not null)
        {
            bool was = p.Online;
            p.Online = true;
            p.LastSeen = ctx.Timestamp;
            ctx.Db.player.Identity.Update(p);
            Pos(ctx, p);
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
        Pos(ctx, ctx.Db.player.Identity.Find(ctx.Sender)!);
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

    /// <summary>The player's exact position, created from their tile the first time it's needed.</summary>
    static PlayerPos Pos(ReducerContext ctx, Player p)
    {
        var pos = ctx.Db.player_pos.Identity.Find(p.Identity);
        if (pos is not null) return pos;
        return ctx.Db.player_pos.Insert(new PlayerPos { Identity = p.Identity, X = p.X, Y = p.Y });
    }

    /// <summary>The server moves a player (respawn). Moves the client sent from the old spot are dropped. Caller persists <paramref name="p"/>.</summary>
    public static void WarpTo(ReducerContext ctx, Player p, int x, int y)
    {
        p.X = x;
        p.Y = y;
        var pos = Pos(ctx, p);
        pos.X = x;
        pos.Y = y;
        pos.Warp++;
        ctx.Db.player_pos.Identity.Update(pos);
    }

    /// <summary>
    /// The client walked to (x, y). The server takes it as far as the player's travel budget allows,
    /// so nobody outruns <see cref="MaxSpeed"/>. <paramref name="seq"/> is echoed back for reconciling;
    /// a <paramref name="warp"/> older than the server's means the move predates a respawn and is ignored.
    /// </summary>
    [Reducer]
    public static void MoveTo(ReducerContext ctx, float x, float y, uint seq, uint warp)
    {
        var p = Me(ctx);
        var pos = Pos(ctx, p);
        if (warp != pos.Warp || p.Hp <= 0 || !float.IsFinite(x) || !float.IsFinite(y)) return;

        long now = ctx.Timestamp.MicrosecondsSinceUnixEpoch;
        float dt = Math.Clamp((now - pos.LastMicros) / 1e6f, 0f, BurstSeconds);
        pos.Budget = Math.Min(MaxSpeed * BurstSeconds, pos.Budget + MaxSpeed * dt);
        pos.LastMicros = now;

        float dx = Math.Clamp(x, 0f, WorldWidth - 1) - pos.X;
        float dy = Math.Clamp(y, 0f, WorldHeight - 1) - pos.Y;
        float d = MathF.Sqrt(dx * dx + dy * dy);
        if (d > pos.Budget)
        {
            float k = pos.Budget / d;
            dx *= k;
            dy *= k;
            d = pos.Budget;
        }
        pos.Budget -= d;
        pos.X += dx;
        pos.Y += dy;
        pos.Seq = seq;
        ctx.Db.player_pos.Identity.Update(pos);

        // The tile row only changes when the player crosses into another tile.
        int tx = (int)MathF.Floor(pos.X + 0.5f), ty = (int)MathF.Floor(pos.Y + 0.5f); // rounds like JS Math.round
        if (tx != p.X || ty != p.Y)
        {
            p.Facing = Facing(tx - p.X, ty - p.Y);
            p.X = tx;
            p.Y = ty;
            ctx.Db.player.Identity.Update(p);
        }
    }

    static byte Facing(float dx, float dy) =>
        (byte)(Math.Abs(dx) >= Math.Abs(dy) ? (dx > 0 ? 1 : 3) : (dy < 0 ? 0 : 2));

    /// <summary>
    /// A wide sweep toward (dirX, dirY): hits every monster within <see cref="SweepReach"/> whose
    /// direction is within <see cref="SweepHalfAngleCos"/> of it (anything hugging the player is hit
    /// whatever its side). Quietly does nothing while on cooldown or in the safe zone.
    /// </summary>
    [Reducer]
    public static void Attack(ReducerContext ctx, float dirX, float dirY)
    {
        var p = Me(ctx);
        float len = MathF.Sqrt(dirX * dirX + dirY * dirY);
        if (p.Hp <= 0 || !float.IsFinite(len) || len < 1e-4f) return;
        dirX /= len;
        dirY /= len;
        long now = ctx.Timestamp.MicrosecondsSinceUnixEpoch;
        // Monsters can't fight back into the safe zone, so you can't fight out of it either.
        if (now - p.LastActionMicros < ActionIntervalMicros || InSafeZone(Config(ctx), p.X, p.Y)) return;
        p.LastActionMicros = now;
        p.Facing = Facing(dirX, dirY);

        var pos = Pos(ctx, p);
        var hit = new List<Monster>();
        // Only the columns the sweep can reach, through the x index (a full scan read all 400 rows per swing).
        int reach = (int)MathF.Ceiling(SweepReach);
        int px = (int)MathF.Round(pos.X);
        foreach (var m in ctx.Db.monster.X.Filter((px - reach, px + reach)))
        {
            float dx = m.X - pos.X, dy = m.Y - pos.Y;
            float d = MathF.Sqrt(dx * dx + dy * dy);
            if (d > SweepReach) continue;
            if (d > 1.1f && (dx * dirX + dy * dirY) / d < SweepHalfAngleCos) continue;
            hit.Add(m);
        }
        foreach (var m in hit) PlayerAttack(ctx, p, m);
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
