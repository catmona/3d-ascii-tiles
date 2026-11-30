using SpacetimeDB;

public static partial class Module
{
    /// <summary>
    /// The world every client grows: new TileMap(20, 1024, 1024) in src/render/Renderer.ts, from
    /// TileMap's default seed, with its spawn just south of the castle (tests/parity.test.ts checks these).
    /// </summary>
    public const int WorldWidth = 1024;
    public const int WorldHeight = 1024;
    public const uint WorldSeed = 1337;
    public const int WorldSpawnX = 503;
    public const int WorldSpawnY = 545;
    public const int SafeRadius = 6;
    /// <summary>Monsters live within this many tiles of spawn (the rest of the world is a long walk).</summary>
    public const int MonsterRange = 200;

    public static bool InBounds(int x, int y) => x >= 0 && y >= 0 && x < WorldWidth && y < WorldHeight;

    public static WorldConfig Config(ReducerContext ctx) =>
        ctx.Db.world_config.Id.Find(0) ?? throw new Exception("World not initialised");

    /// <summary>A world made by an older module keeps its old config row: bring it in line with this one.</summary>
    public static WorldConfig SyncWorldConfig(ReducerContext ctx)
    {
        var cfg = Config(ctx);
        if (cfg.Width == WorldWidth && cfg.Height == WorldHeight && cfg.Seed == WorldSeed &&
            cfg.SpawnX == WorldSpawnX && cfg.SpawnY == WorldSpawnY && cfg.SafeRadius == SafeRadius)
            return cfg;
        cfg.Width = WorldWidth;
        cfg.Height = WorldHeight;
        cfg.Seed = WorldSeed;
        cfg.SpawnX = WorldSpawnX;
        cfg.SpawnY = WorldSpawnY;
        cfg.SafeRadius = SafeRadius;
        ctx.Db.world_config.Id.Update(cfg);
        Log.Info("World config updated to the current map");
        return cfg;
    }

    public static bool InSafeZone(WorldConfig cfg, int x, int y) =>
        Math.Max(Math.Abs(x - cfg.SpawnX), Math.Abs(y - cfg.SpawnY)) <= cfg.SafeRadius;
}
