using SpacetimeDB;

/// <summary>
/// 3D ASCII Tiles — the multiplayer server (SpacetimeDB module).
/// Every table, reducer and helper lives in this partial class, split across files by topic:
///   Tables.cs   schema
///   World.cs    world size, map seed, bounds
///   Players.cs  connection lifecycle, movement, items
///   Combat.cs   damage, death, experience
///   Monsters.cs monster definitions, spawning and AI
///   Tick.cs     scheduled world tick (AI, regen, fx cleanup)
///   Chat.cs     chat + slash commands
/// </summary>
public static partial class Module
{
    // ───────────────────────────── world ─────────────────────────────

    /// <summary>
    /// The map itself is the client's procedural TileMap (400×400 of grass glyphs); the server only
    /// hands out the seed so every player generates the same one.
    /// </summary>
    [Table(Name = "world_config", Public = true)]
    public partial class WorldConfig
    {
        [PrimaryKey]
        public uint Id;
        public uint Width;
        public uint Height;
        public uint Seed;
        public int SpawnX;
        public int SpawnY;
        /// <summary>Chebyshev radius around spawn that monsters can't enter.</summary>
        public int SafeRadius;
        public Timestamp CreatedAt;
    }

    /// <summary>Single-row bookkeeping for the world tick.</summary>
    [Table(Name = "world_clock")]
    public partial class WorldClock
    {
        [PrimaryKey]
        public uint Id;
        public ulong Ticks;
    }

    [Table(Name = "tick_schedule", Scheduled = nameof(WorldTick), ScheduledAt = nameof(ScheduledAt))]
    public partial class TickSchedule
    {
        [PrimaryKey, AutoInc]
        public ulong ScheduledId;
        public ScheduleAt ScheduledAt = null!;
    }

    // ───────────────────────────── actors ─────────────────────────────

    [Table(Name = "player", Public = true)]
    public partial class Player
    {
        [PrimaryKey]
        public Identity Identity;
        public string Name = "";
        public string Color = "#ffffff";
        public bool Online;

        public int X;
        public int Y;
        /// <summary>0 = north, 1 = east, 2 = south, 3 = west.</summary>
        public byte Facing;

        public int Hp;
        public int MaxHp;
        public int Level;
        public int Xp;

        public int Gold;
        public int Potions;

        public int Kills;
        public int Deaths;

        /// <summary>Last movement sequence number the server processed — lets clients reconcile prediction.</summary>
        public uint MoveSeq;
        public long LastMoveMicros;
        public long LastActionMicros;
        public long LastHurtMicros;
        public long LastChatMicros;
        public Timestamp LastSeen;
        public Timestamp CreatedAt;
    }

    [Table(Name = "monster", Public = true)]
    public partial class Monster
    {
        [PrimaryKey, AutoInc]
        public ulong Id;
        public byte Kind;
        public int X;
        public int Y;
        public int Hp;
        public int MaxHp;
        public int HomeX;
        public int HomeY;
    }

    public enum FxKind : byte
    {
        HitMonster,
        HitPlayer,
        Heal,
        Xp,
        LevelUp,
        Death,
        Harvest,
        Build,
        Miss,
        Loot,
    }

    /// <summary>Short-lived visual events (floating numbers, flashes). Deleted by the tick after a few seconds.</summary>
    [Table(Name = "fx", Public = true)]
    public partial class Fx
    {
        [PrimaryKey, AutoInc]
        public ulong Id;
        public byte Kind;
        public int X;
        public int Y;
        public string Text = "";
        /// <summary>Who caused it (player identity hex) or empty.</summary>
        public string Source = "";
        public Timestamp At;
    }

    // ───────────────────────────── chat ─────────────────────────────

    [SpacetimeDB.Type]
    public enum MsgChannel
    {
        Global,
        System,
        Emote,
    }

    [Table(Name = "message", Public = true)]
    public partial class Message
    {
        [PrimaryKey, AutoInc]
        public ulong Id;
        public Identity Sender;
        public Timestamp Sent;
        public string Text = "";
        public MsgChannel Channel = MsgChannel.Global;
    }
}
