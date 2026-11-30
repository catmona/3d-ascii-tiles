using SpacetimeDB;

/// <summary>
/// The world director, Phase 0 (docs/world-director-plan.md, sections 5-7 and 11): named regions,
/// kill and death tallies, and a pass once a minute of online world-time that folds the tallies
/// into each region's pressure and stage and writes stage changes to the chronicle. Stages don't
/// change the game yet (Phase 1 ties them to the spawn mix).
///
/// Every director clock is online world-time: the pass runs inside WorldTick, which stops when
/// nobody is online, so an empty world neither changes nor costs anything.
/// </summary>
public static partial class Module
{
    /// <summary>Off: the world plays exactly as it did before the director (republish to change).</summary>
    public const bool DirectorEnabled = true;

    // ───────────────────────────── tuning ─────────────────────────────

    const long DirectorPassMicros = 60_000_000;
    /// <summary>WorldTick looks at the director's clock this often (ticks), not every tick: a row read costs.</summary>
    const ulong DirectorCheckTicks = 25;
    const int PressureMax = 1000;
    /// <summary>Calm below this, Stirring from here to <see cref="WildAbove"/>, Wild above that.</summary>
    const int StirringFrom = 200;
    const int WildAbove = 500;
    /// <summary>A region keeps its stage this long (online) before it may change again: no flicker.</summary>
    const long StageDwellMicros = 30L * 60_000_000;
    /// <summary>Pressure added per pass for each online minute since a player was last in the region, up to the cap.</summary>
    const int NeglectRate = 1;
    const int NeglectCapMinutes = 10;
    /// <summary>Pressure removed per kill in the region this pass, up to the cap (one farmer can't pin a region Calm).</summary>
    const int KillWeight = 4;
    const int KillCap = 25;
    const int ChronicleKeep = 100;

    // ───────────────────────────── regions ─────────────────────────────

    /// <summary>Must stay in sync with src/data/regions.ts (checked by tests/parity.test.ts).</summary>
    public enum RegionId : byte
    {
        Castle,
        Meadows,
        NorthWild,
        EastWild,
        SouthWild,
        WestWild,
        SouthwestHauntedWood,
        EastFairyWood,
        NortheastHauntedWood,
        NorthwestFairyWood,
    }

    public static readonly string[] RegionNames =
    {
        "the Castle",
        "the Meadows",
        "the North Wild",
        "the East Wild",
        "the South Wild",
        "the West Wild",
        "the Southwest Haunted Wood",
        "the East Fairy Wood",
        "the Northeast Haunted Wood",
        "the Northwest Fairy Wood",
    };

    public const int RegionCount = 10;
    /// <summary>Chebyshev radius around spawn that counts as the castle: the safe zone and a margin.</summary>
    public const int CastleRadius = 10;
    /// <summary>Straight-line radius around spawn that counts as the Meadows (PickKind's starter ring).</summary>
    public const int MeadowsRadius = 40;

    public record RealmCircle(RegionId Id, int X, int Y, int Radius);

    /// <summary>
    /// The client's four realms (TileMap's realms at a 1024 map), as plain circles: the client
    /// wobbles their edges with noise the server can't grow, so a step or two at the rim may differ.
    /// </summary>
    public static readonly RealmCircle[] RealmCircles =
    {
        new(RegionId.SouthwestHauntedWood, 362, 552, 95),
        new(RegionId.NortheastHauntedWood, 772, 302, 110),
        new(RegionId.EastFairyWood, 662, 472, 85),
        new(RegionId.NorthwestFairyWood, 272, 262, 95),
    };

    /// <summary>Which region a tile is in. Integer math only, so the TypeScript twin agrees exactly.</summary>
    public static RegionId RegionAt(int x, int y)
    {
        int dx = x - WorldSpawnX, dy = y - WorldSpawnY;
        if (Math.Max(Math.Abs(dx), Math.Abs(dy)) <= CastleRadius) return RegionId.Castle;
        if (dx * dx + dy * dy < MeadowsRadius * MeadowsRadius) return RegionId.Meadows;
        foreach (var r in RealmCircles)
        {
            int rx = x - r.X, ry = y - r.Y;
            if (rx * rx + ry * ry < r.Radius * r.Radius) return r.Id;
        }
        if (Math.Abs(dy) >= Math.Abs(dx)) return dy < 0 ? RegionId.NorthWild : RegionId.SouthWild;
        return dx > 0 ? RegionId.EastWild : RegionId.WestWild;
    }

    public enum RegionStage : byte
    {
        Calm,
        Stirring,
        Wild,
    }

    /// <summary>The castle and the quiet far woods never change; the Meadows can't go Wild.</summary>
    static int PressureCeiling(RegionId id) => id switch
    {
        RegionId.Castle => 0,
        RegionId.NortheastHauntedWood or RegionId.NorthwestFairyWood => 0,
        RegionId.Meadows => WildAbove - 50,
        _ => PressureMax,
    };

    static RegionStage StageFor(int pressure) =>
        pressure > WildAbove ? RegionStage.Wild : pressure >= StirringFrom ? RegionStage.Stirring : RegionStage.Calm;

    static Region SeedRegion(RegionId id, long world)
    {
        int pressure = id switch
        {
            RegionId.Meadows => 100,
            _ => Math.Min(300, PressureCeiling(id)),
        };
        return new Region
        {
            Id = (byte)id,
            Name = RegionNames[(int)id],
            Pressure = pressure,
            Stage = (byte)StageFor(pressure),
            StageSinceWorld = world,
        };
    }

    // ───────────────────────────── tallies ─────────────────────────────

    /// <summary>A monster died at (x, y): one row update by primary key.</summary>
    public static void TallyKill(ReducerContext ctx, int x, int y)
    {
        if (!DirectorEnabled) return;
        var t = Tally(ctx, RegionAt(x, y));
        t.Kills++;
        ctx.Db.region_tally.RegionId.Update(t);
    }

    /// <summary>A player died at (x, y).</summary>
    public static void TallyDeath(ReducerContext ctx, int x, int y)
    {
        if (!DirectorEnabled) return;
        var t = Tally(ctx, RegionAt(x, y));
        t.Deaths++;
        ctx.Db.region_tally.RegionId.Update(t);
    }

    /// <summary>
    /// Created on first use. LastVisitWorld starts at 0, which is safe: a kill or death here is a
    /// visit, and the pass stamps it with the current world-time when it folds the tally.
    /// </summary>
    static RegionTally Tally(ReducerContext ctx, RegionId id) =>
        ctx.Db.region_tally.RegionId.Find((byte)id) ?? ctx.Db.region_tally.Insert(new RegionTally { RegionId = (byte)id });

    // ───────────────────────────── the pass ─────────────────────────────

    /// <summary>
    /// Called by every WorldTick; runs a pass once 60 s have passed since the last one. A pass that
    /// throws is logged and skipped, and its clock still advances: an exception would otherwise roll
    /// back the whole tick and retry every 200 ms, freezing the monsters.
    /// </summary>
    static void MaybeDirectorPass(ReducerContext ctx, ulong tick, List<Player> online, long now)
    {
        if (!DirectorEnabled || tick % DirectorCheckTicks != 0) return;
        var st = ctx.Db.director_state.Id.Find(0) ?? ctx.Db.director_state.Insert(new DirectorState { Id = 0, LastPassMicros = now });
        long since = now - st.LastPassMicros;
        if (since < DirectorPassMicros) return;

        // The first pass after a wake must not count the hours the world slept.
        st.OnlineWorldMicros += Math.Min(since, DirectorPassMicros);
        st.LastPassMicros = now;
        try
        {
            DirectorPass(ctx, st.OnlineWorldMicros, online);
        }
        catch (Exception e)
        {
            Log.Error($"Director pass failed (the world goes on): {e}");
        }
        ctx.Db.director_state.Id.Update(st);
    }

    /// <summary>Folds the tallies into pressure and stage. Reads everything first, writes at the end.</summary>
    static void DirectorPass(ReducerContext ctx, long world, List<Player> online)
    {
        // Read.
        var regions = new Region?[RegionCount];
        var tallies = new RegionTally?[RegionCount];
        foreach (var r in ctx.Db.region.Iter()) if (r.Id < RegionCount) regions[r.Id] = r;
        foreach (var t in ctx.Db.region_tally.Iter()) if (t.RegionId < RegionCount) tallies[t.RegionId] = t;
        var present = new bool[RegionCount];
        foreach (var p in online) present[(int)RegionAt(p.X, p.Y)] = true;

        // Decide.
        var newRegions = new List<Region>();
        var changedRegions = new List<Region>();
        var newTallies = new List<RegionTally>();
        var changedTallies = new List<RegionTally>();
        var entries = new List<(byte, string)>();
        for (int i = 0; i < RegionCount; i++)
        {
            var id = (RegionId)i;
            var r = regions[i];
            if (r is null) { r = SeedRegion(id, world); newRegions.Add(r); }
            var t = tallies[i];
            if (t is null) { t = new RegionTally { RegionId = (byte)i, LastVisitWorld = world }; newTallies.Add(t); }
            else changedTallies.Add(t);

            int kills = t.Kills, deaths = t.Deaths;
            if (present[i] || kills > 0 || deaths > 0) t.LastVisitWorld = world;
            long idleMinutes = (world - t.LastVisitWorld) / 60_000_000;
            int rise = NeglectRate * (int)Math.Min(idleMinutes, NeglectCapMinutes);
            int fall = KillWeight * Math.Min(kills, KillCap);
            int pressure = Math.Clamp(r.Pressure + rise - fall, 0, PressureCeiling(id));

            bool changed = pressure != r.Pressure || kills > 0 || deaths > 0;
            r.Pressure = pressure;
            r.KillsInStage += kills;
            r.DeathsInStage += deaths;
            t.Kills = 0;
            t.Deaths = 0;

            var stage = StageFor(pressure);
            if ((byte)stage != r.Stage && world - r.StageSinceWorld >= StageDwellMicros)
            {
                var old = (RegionStage)r.Stage;
                r.Cause = StageCause(r, old, stage, world - t.LastVisitWorld, world - r.StageSinceWorld);
                r.Stage = (byte)stage;
                r.StageSinceWorld = world;
                r.KillsInStage = 0;
                r.DeathsInStage = 0;
                entries.Add(((byte)i, r.Cause));
                changed = true;
            }
            if (changed && !newRegions.Contains(r)) changedRegions.Add(r);
        }

        // Write.
        foreach (var r in newRegions) ctx.Db.region.Insert(r);
        foreach (var r in changedRegions) ctx.Db.region.Id.Update(r);
        foreach (var t in newTallies) ctx.Db.region_tally.Insert(t);
        foreach (var t in changedTallies) ctx.Db.region_tally.RegionId.Update(t);
        foreach (var (regionId, text) in entries) WriteChronicle(ctx, regionId, text);
    }

    /// <summary>"The East Wild grew wild: no one has hunted there in 3 hours."</summary>
    static string StageCause(Region r, RegionStage from, RegionStage to, long idleMicros, long inStageMicros)
    {
        string name = char.ToUpperInvariant(r.Name[0]) + r.Name[1..];
        if (to > from)
        {
            string verb = to == RegionStage.Wild ? "grew wild" : "began to stir";
            string why = idleMicros >= 60L * 60_000_000
                ? $"no one has hunted there in {Span(idleMicros)}"
                : r.KillsInStage == 0
                    ? $"not one monster was cleared there in {Span(inStageMicros)}"
                    : $"only {Plural(r.KillsInStage, "monster")} were cleared there in {Span(inStageMicros)}";
            return $"{name} {verb}: {why}.";
        }
        string calmed = to == RegionStage.Calm ? "calmed" : "quieted";
        string deaths = r.DeathsInStage > 0 ? $", at the cost of {Plural(r.DeathsInStage, "life", "lives")}" : "";
        return $"{name} {calmed}: hunters cleared {Plural(r.KillsInStage, "monster")} there in {Span(inStageMicros)}{deaths}.";
    }

    static string Plural(int n, string one, string? many = null) => n == 1 ? $"1 {one}" : $"{n} {many ?? one + "s"}";

    /// <summary>Online world-time as words: "40 minutes", "3 hours".</summary>
    static string Span(long micros)
    {
        long minutes = Math.Max(1, micros / 60_000_000);
        return minutes < 90 ? Plural((int)minutes, "minute") : Plural((int)(minutes / 60), "hour");
    }

    /// <summary>Adds a chronicle line, keeping the newest <see cref="ChronicleKeep"/>. Lines are rare, so the trim may scan.</summary>
    public static void WriteChronicle(ReducerContext ctx, byte regionId, string text)
    {
        ctx.Db.chronicle.Insert(new Chronicle { AtMicros = ctx.Timestamp.MicrosecondsSinceUnixEpoch, RegionId = regionId, Text = text });
        if (ctx.Db.chronicle.Count <= ChronicleKeep) return;
        var ids = new List<ulong>();
        foreach (var c in ctx.Db.chronicle.Iter()) ids.Add(c.Id);
        ids.Sort();
        for (int i = 0; i < ids.Count - ChronicleKeep; i++) ctx.Db.chronicle.Id.Delete(ids[i]);
    }
}
