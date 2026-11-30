using SpacetimeDB;

/// <summary>
/// The multiplayer server (SpacetimeDB module).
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

        /// <summary>The tile the player stands on (<see cref="PlayerPos"/> rounded) — what monsters and the safe zone go by.</summary>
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

        /// <summary>Unused since movement moved to <see cref="PlayerPos"/> (kept: columns can't be dropped without a wipe).</summary>
        public uint MoveSeq;
        public long LastMoveMicros;
        public long LastActionMicros;
        public long LastHurtMicros;
        public long LastChatMicros;
        public Timestamp LastSeen;
        public Timestamp CreatedAt;
    }

    /// <summary>
    /// Where a player really stands, to a fraction of a tile. Players move freely; the client sends
    /// where it walked to (<see cref="Module.MoveTo"/>) and the server holds it to a top speed.
    /// </summary>
    [Table(Name = "player_pos", Public = true)]
    public partial class PlayerPos
    {
        [PrimaryKey]
        public Identity Identity;
        public float X;
        public float Y;
        /// <summary>Last MoveTo sequence number processed — lets the client check its prediction.</summary>
        public uint Seq;
        /// <summary>Bumped whenever the server moves the player itself (respawn); moves sent before that are dropped.</summary>
        public uint Warp;
        /// <summary>Tiles the player may still travel right now (refills at the top speed).</summary>
        public float Budget;
        public long LastMicros;
    }

    [Table(Name = "monster", Public = true)]
    public partial class Monster
    {
        [PrimaryKey, AutoInc]
        public ulong Id;
        public byte Kind;
        /// <summary>
        /// Indexed so the tick and sweeps read only the columns near a player, not all 400 rows.
        /// One range seek per player beats a seek per column: each seek costs about as much as
        /// decoding a hundred rows.
        /// </summary>
        [SpacetimeDB.Index.BTree]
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

    // ───────────────────────────── director (Director.cs) ─────────────────────────────
    // New tables only, each created on first use (Init never runs on the live database).
    // Columns can't be added later without a wipe, so these carry the Phase 1 fields already.

    /// <summary>Single row: the director's clocks.</summary>
    [Table(Name = "director_state")]
    public partial class DirectorState
    {
        [PrimaryKey]
        public uint Id;
        /// <summary>Wall clock: WorldTick runs a pass when 60 s have passed since this.</summary>
        public long LastPassMicros;
        /// <summary>Online world-time: advances only while someone is online. Every director timer uses it.</summary>
        public long OnlineWorldMicros;
        /// <summary>Online world-time when the next Champion Hunt may start (Phase 1).</summary>
        public long NextChampionAt;
    }

    /// <summary>One row per region (<see cref="RegionId"/>), updated at most once a pass.</summary>
    [Table(Name = "region", Public = true)]
    public partial class Region
    {
        [PrimaryKey]
        public byte Id;
        public string Name = "";
        /// <summary>0 to 1000: neglect raises it, hunting lowers it.</summary>
        public int Pressure;
        /// <summary><see cref="RegionStage"/>.</summary>
        public byte Stage;
        /// <summary>Online world-time the region entered its stage.</summary>
        public long StageSinceWorld;
        /// <summary>Why the last stage change happened, in words: the chronicle line.</summary>
        public string Cause = "";
        public int KillsInStage;
        public int DeathsInStage;
    }

    /// <summary>Private hot counters, bumped by kills and deaths and folded into <see cref="Region"/> each pass.</summary>
    [Table(Name = "region_tally")]
    public partial class RegionTally
    {
        [PrimaryKey]
        public byte RegionId;
        public int Kills;
        public int Deaths;
        /// <summary>Online world-time a player was last seen here (0 until the first pass stamps it).</summary>
        public long LastVisitWorld;
    }

    /// <summary>What changed in the world and why, newest 100 kept.</summary>
    [Table(Name = "chronicle", Public = true)]
    public partial class Chronicle
    {
        [PrimaryKey, AutoInc]
        public ulong Id;
        public long AtMicros;
        public byte RegionId;
        public string Text = "";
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
