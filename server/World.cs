using SpacetimeDB;

public static partial class Module
{
    /// <summary>Same size as the original TileMap (new TileMap(20, 400, 400)).</summary>
    public const int WorldWidth = 400;
    public const int WorldHeight = 400;
    public const int SafeRadius = 6;

    public static bool InBounds(int x, int y) => x >= 0 && y >= 0 && x < WorldWidth && y < WorldHeight;

    public static WorldConfig Config(ReducerContext ctx) =>
        ctx.Db.world_config.Id.Find(0) ?? throw new Exception("World not initialised");

    public static bool InSafeZone(WorldConfig cfg, int x, int y) =>
        Math.Max(Math.Abs(x - cfg.SpawnX), Math.Abs(y - cfg.SpawnY)) <= cfg.SafeRadius;
}
