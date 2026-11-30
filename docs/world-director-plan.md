# World director plan (November 30, 2026)

This is the design plan for Wanderers' AI "world director", the system that keeps the shared world changing for everyone. It builds on [ai-director-research.md](ai-director-research.md), the first research pass, and does not repeat it. Nothing here is built yet. The plan is meant to be decided from, so the open questions at the end are the owner's.

**The constraint everything follows:** Wanderers is an MMO, not a survival game. There are no hordes, no waves and no stress pacing. The director never adds monsters to raise tension. Instead it changes **who lives where**, **what is happening** in the world and **what the world remembers**.

**How sources are marked.** Six research agents ran on November 30, 2026. Many publisher pages refused automated reads, so some claims rest on search summaries rather than a full read; those are marked *(summary)*. Anything marked *(inferred)* is design reasoning, not a source.

---

## 1. The recommendation in one page

Build a **rule-based director inside the SpacetimeDB module** that runs once a minute. Optionally, add an **LLM writer outside the module** later, which only writes text.

1. **Regions with a memory.** The map is split into about ten named regions (the castle, the meadows, four compass wilds and the four realms the client already grows). Each region has one **pressure** value. It rises slowly when players leave the region alone and falls when they hunt there. Pressure moves the region through visible stages (Calm, Stirring, Wild, Held). The stage changes which monsters spawn there and what the land looks like, but never how many monsters there are: `MonsterTarget` stays 400.
2. **Public events that anyone can walk into.** The director picks events from a small deck of cards, using the region states and the number of players online. Every event scales with the players nearby, can be won solo, pays by contribution with no tagging, and leaves something visible behind whether it is won or lost.
3. **Named champions with memory.** A Wild region can produce a champion with a name, an epithet, a rank and a short memory of who fought it. A champion that wins grows and comes back. A champion that falls goes into the chronicle with the names of the players who killed it.
4. **A chronicle that explains everything.** Every change the director makes is written as a fact with a cause and the names of the players involved. The facts feed a town board, world announcements and NPC rumours.
5. **An LLM only as a writer, later.** An external worker writes names, blurbs and rumours in nightly batches into a private pool. Deterministic code picks what happens and applies all the numbers. No player text ever reaches a prompt. If the LLM is off, the game plays the same with canned text.

**The smallest slice that is fun (Phase 1):** region pressure for six regions, with a tint and a spawn-mix change per stage, plus **one event type, the Champion Hunt**. It has a world announcement, a beacon with an edge-of-screen pointer, contribution tiers and a chronicle line naming the slayers. If the champion survives, it returns later with a higher rank and a taunt that names the players it beat. That one loop already delivers "the world reacts to what we did" and "something is happening that I can walk to".

---

## 2. Design pillars

1. **The world is the protagonist, not the player's pulse.** The director acts on places, factions and champions, never on one group's stress level. Monster count is fixed, and only the mix and the landmarks change.
2. **Facts first, story second.** The simulation records what happened, and the explanation is written afterwards. This is how Caves of Qud makes procedural history convincing: events first, then explanations that make them fit ([Game Developer on Grinblat and Bucklew's talk](https://www.gamedeveloper.com/design/video-procedurally-generating-history-in-i-caves-of-qud-i-), [PCG paper](https://pcgworkshop.com/archive/grinblat2017subverting.pdf)). Dwarf Fortress does the same with one event log, linked to figures and sites, that every view reads ([DF wiki: Legends](https://dwarffortresswiki.org/legends), [Historical figure](https://dwarffortresswiki.org/Historical_figure)).
3. **Every hidden value has a visible tell, and every tell has a stated cause.** Tynan Sylvester argues that a system players cannot form a mental model of might as well be a random number generator ([The Complexity Fallacy](https://gamedeveloper.com/design/the-complexity-fallacy)). Raph Koster makes a similar point: twelve hidden levels shown through three animations read as three levels ([Koster blog](https://www.raphkoster.com/?p=2486), *(summary)*). Ultima Online's ecology is the cautionary tale of a simulation built and never seen ([Koster on the UO ecology](https://www.raphkoster.com/?p=46439)).
4. **Players decide where and whether.** EVE's Triglavian invasion let fighting decide which systems fell, and the result, the Pochven region, is still there ([Kotaku](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477)). The criticism was that players picked only *where*, not *whether* ([forum, player opinion](https://forums.eveonline.com/t/how-ccp-screwed-over-half-the-participants-in-the-triglavian-invasions-chapter-3/274170)). In Asheron's Call, Thistledown's players held the Shard of the Herald, and the developers buffed the attackers by 12,000% to keep the plot on schedule ([loresraat](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)). The director must never overrule a community win. Every outcome branches into a playable world.
5. **It works with one player and with a hundred.** Warhammer Online's public quests had fixed requirements, and two months after launch they were ghost towns that could not be finished ([Ten Ton Hammer](https://www.tentonhammer.com/articles/war-public-quests-hey-where-is-everybody), *(summary)*). FFXIV's FATEs scale HP and spawns with the number of participants ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)). Every event scales live, and the world pauses when nobody is online (see 4.3).
6. **Change is real, failure is soft.** Guild Wars 2's "persistent, not permanent" events were read as an illusion of change ([Engadget critique, 2012](https://www.engadget.com/2012/08/28/a-critical-look-at-guild-wars-2/), *(summary)*). Rift's rifts had "no stakes" and were skipped once their rewards fell behind ([Engadget, 2011](https://www.engadget.com/2011/07/13/enter-at-your-own-rift-are-rifts-in-danger-of-collapsing/)). The director's changes stay until players change them back. Failure costs something visible but recoverable, like New World's downgraded upgrades with no lost land ([New World](https://www.newworld.com/en-us/news/articles/fight-the-world-invasions)) or FFXIV's consolation bonus for a FATE that fails late ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).
7. **Bounded, boring to run, fine without the LLM.** The director has a fixed cost per pass, one cheap table update per kill, and no running cost unless the LLM writer is switched on. It automates what Asheron's Call and Ultima Online needed staff for: AC's live events fell from about ten a year to zero when the team shrank ([loresraat: Live Event](https://loresraat.org/wiki/Live_Event)), and UO moved champion spawns to dynamic locations in 2020 ([UO Publish 109](https://uo.com/?p=2094), *(summary)*).

**On Cardinal.** In Sword Art Online, Cardinal is fiction: one engine that runs NPCs, keeps the balance, monitors players and generates quests with no human upkeep ([SAO wiki](https://swordartonline.fandom.com/wiki/Cardinal_System)). Nothing in the research says how it would actually work. This plan takes Cardinal as a goal, **one steward with authority over the shared world**, and builds it from proven parts: RimWorld-style intent meters, EVE-style shared progress bars, Nemesis-style memory and Qud-style retroactive lore. It recombines authored templates and writes text. It does not invent new mechanics, and no shipped system does that well.

---

## 3. What exists today (fits the plan around the code)

- **Tick.** `WorldTick` runs every 200 ms through a scheduled interval row inserted in `Init` ([Tables.cs](../server/Tables.cs) `tick_schedule`, [Players.cs](../server/Players.cs) `Init`). Every tick it scans every monster and player ([Tick.cs](../server/Tick.cs)). Monsters only act within 28 tiles of an online player, but the scan itself still decodes all 400 monster rows every tick.
- **Tick cost (live Maincloud dashboard, reported by the deployment session).** The free tier is 2,500 TeV a month. With nobody online, the old 200 ms tick used about 80 TeV an hour, which would spend the whole month's free tier in about 31 hours. 95% of that was CPU, mostly `new List<Monster>(ctx.Db.monster.Iter())` decoding every monster on every tick, about 9M wasm instructions per tick. Commit `0d2a8ff`, live on `main` and `multiplayer`, makes `WorldTick` cancel its own `tick_schedule` row when no player is online, and `WakeWorld()` in `ClientConnected` inserts it again. **An empty world now costs almost nothing, and the director must keep it that way** (section 6).
- **Monsters.** There are seven kinds. `PickKind` chooses by distance from spawn only. Spawns happen within 200 tiles of spawn, never within 14 tiles of a player, and the population target is 400 ([Monsters.cs](../server/Monsters.cs)).
- **Combat.** A kill pays gold, maybe a potion, and XP. A player's death costs half their gold and respawns them at the shrine. A troll kill already makes a system message ([Combat.cs](../server/Combat.cs)).
- **Chat.** One `message` table, capped at 300 rows, with a `System` channel ([Chat.cs](../server/Chat.cs)). World announcements can use it from day one.
- **Map.** The server holds only the seed. The client grows the 1024 x 1024 map, including **four realms**: two haunted woods and two fairy woods at fixed offsets from the map centre ([src/map/TileMap.ts](../src/map/TileMap.ts)). Two of the four sit beyond the current 200-tile monster range: the north-east haunted wood (about 290 tiles from spawn) and the north-west fairy wood (about 370 tiles). See open question 9.
- **Stack.** SpacetimeDB **1.3** C# module ([StdbModule.csproj](../server/StdbModule.csproj)) on Maincloud. 1.3 reducers cannot make HTTP calls. Procedures with `ctx.Http` arrived in 1.10 for Rust and TypeScript, and C# support followed in the 1.11 to 1.12 range as unstable ([v1.10.0 notes](https://newreleases.io/project/github/clockworklabs/SpacetimeDB/release/v1.10.0), [1.12 procedures docs](https://spacetimedb.com/docs/1.12.0/functions/procedures)). Moving to 2.x is a breaking upgrade: `Name=` becomes `Accessor=`, there is a new WebSocket protocol, and the TypeScript client SDK must move with it ([upgrade guide](https://spacetimedb.com/docs/upgrade)). **Nothing in this plan needs the upgrade.**

---

## 4. What the director knows and controls

### 4.1 Inputs (what it can see)

| Input | Source | Notes |
|---|---|---|
| Kills by monster kind, per region | `region_tally`, bumped in `PlayerAttack` on a kill | One indexed update per kill |
| Player deaths, per region | `region_tally`, bumped in `KillPlayer` | |
| Player-minutes, per region | Director pass counts online players by region | Measures presence, not just violence |
| Online player count | `player.Online` | Sets event budget and scaling |
| Event outcomes and contributions | `world_event`, `event_contribution` | |
| Champion records | `champion`, `champion_memory` | |
| Time of day (server time) | `ctx.Timestamp` | Night variants, as FFXIV uses weather ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)) |

**What it never sees:** chat text, player names inside any prompt (see 7), or anything about an individual player beyond event credit and champion memory.

### 4.2 Outputs (what it can change)

| It controls | Within these limits |
|---|---|
| Region pressure and stage | Hysteresis plus a minimum dwell time per stage, so regions don't flicker |
| Spawn mix per region (`PickKind`) | Total monster count, spawn rate and the 14-tile no-spawn ring around players stay as they are |
| Landmarks: camps, banners, memorials, graves | Glyph and tint changes drawn by the client from region and landmark rows |
| Public events: start, place, scale, resolve | Concurrent cap tied to players online; never inside the castle or the inner meadow |
| Champions: create, roam, rank up, retire | At most one per region; rank capped at 5; never enters Calm regions |
| Chronicle entries, announcements, rumours | Text from canned templates, or approved LLM cards |
| Reward tier per event | Picks from fixed reward tables; **never** sets amounts itself |

**What it never touches:** damage formulas, XP curves, player stats, the monster cap, or rewards outside the tables.

### 4.3 Low population: the world sleeps

Pressure drifts by **online world-time**, not wall-clock time. If nobody is online, the director doesn't run at all, because it rides on `WorldTick`, which sleeps (section 7). This answers the classic low-population failure: an empty server at 3 AM does not wake to every region Held and every event expired *(inferred from the WAR and GW2 experience above)*. Drift rates and event budgets also scale with online count, so ten players see more happening than two, but two players still see the world move.

---

## 5. Region state model

### 5.1 Regions

`RegionAt(x, y)` is a pure function written once in C# and once in TypeScript. A parity test checks the two agree, the way `MonsterKind` and `ENEMIES` are kept in sync today (`tests/parity.test.ts`). The proposed regions:

| Id | Region | Shape | Director role |
|---|---|---|---|
| 0 | Castle | Safe radius plus a margin | Never changes. Holds the chronicle board and the herald |
| 1 | The Meadows | Within 40 tiles of spawn | Starter area, capped at Stirring |
| 2-5 | North, East, South and West Wilds | 40-200 tiles, by compass sector | Full state range |
| 6-9 | The four realms | The client's realm circles (these override the sectors) | Full state range, with themed variants (haunted, fairy) |

Named regions beat a grid because players can name them in chat, the chronicle can say "the East Wild", and each realm already has its own look *(inferred)*.

### 5.2 Pressure and stages

Pressure is an integer from 0 to 1000 per region. Each director pass (60 s) applies:

```
pressure += neglect_rate * (minutes since a player was last there, capped)   // slow rise
pressure -= kill_weight * kills_here_this_pass                               // hunting calms it
pressure -= event_bonus on an event won here                                 // big drops
pressure += event_penalty on an event lost here
pressure clamped to [floor(region), ceiling(region)]                         // the Meadows cap at Stirring
```

| Stage | Pressure (enter / leave) | What changes, visibly |
|---|---|---|
| **Calm** | below 200 / above 260 | Softer spawn mix. The tint warms. Can host a Festival (event 8.6). Rumours turn cheerful |
| **Stirring** | 200-500 | Normal mix. Neutral palette |
| **Wild** | above 500 / below 440 | Tougher mix (more wolves, skeletons, trolls). Camp glyphs appear. The tint cools. Can spawn a champion |
| **Held** | A champion has claimed a Wild region | A champion's banner is shown. Region-wide Incursion bar (8.2). Reverts on a Reclaim (8.3) |

- The gap between entering and leaving a stage is the hysteresis.
- Each stage has a 30-minute minimum dwell (online time).
- Every stage change writes one chronicle entry with its top cause: "The East Wild grew wild: no one has hunted there in 3 hours." or "The Meadows calmed: Mira, Tob and 4 others cleared 120 monsters."

The spawn-mix shift is a small change to `PickKind`: a per-stage weight table per region, looked up with one `Find` by primary key. The pattern is the same as RimWorld's storyteller, which reads colony state to pick what to offer ([RimWiki](https://rimworldwiki.com/wiki/AI_Storytellers)), but here state picks **which** creatures, not **how many**.

Calm regions get something good, not just an absence of trouble. A festival, a wandering merchant or a shrine blessing rewards players for keeping a place calm. Without that, the best strategy would be to let regions go wild and farm them *(inferred)*.

---

## 6. Data model (SpacetimeDB 1.3, C#)

**Rules:** only **new tables**, so no columns are added to `monster` or `player`. A comment in [Tables.cs](../server/Tables.cs) already notes that columns can't be dropped without a wipe, and on 1.3 even adding columns to existing tables should be checked against the migration rules before relying on it. Every table follows the existing `[Table(Name = ...)]` style. Hot counters stay private, and the director folds them into public rows once a pass, so a kill doesn't broadcast a region update to every client.

```csharp
// ── no schedule table of its own ──────────────────────────────
// The director runs from inside WorldTick (section 7), so it sleeps whenever WorldTick
// cancels its tick_schedule row, and wakes with WakeWorld(). A separate 60 s schedule
// would keep an empty database awake and billed.

// ── director bookkeeping (private) ────────────────────────────
[Table(Name = "director_state")]          // single row
public partial class DirectorState {
    [PrimaryKey] public uint Id;
    public ulong Passes; public long LastPassMicros;      // WorldTick runs a pass when 60 s have passed since this
    public long OnlineWorldMicros;                        // the "world clock" that only runs while someone is online
    public int IntentChampion, IntentIncursion, IntentBounty, IntentFestival; // RimWorld-style intent meters
    public long LastEventMicros; public bool Enabled; public bool LlmEnabled; public int LlmTokensToday;
}
[Table(Name = "director_admin")]          // who may call admin reducers (owner, LLM worker identity)
public partial class DirectorAdmin { [PrimaryKey] public Identity Identity; public string Role = ""; }

// ── regions ───────────────────────────────────────────────
[Table(Name = "region", Public = true)]   // ~10 rows, updated at most once per pass
public partial class Region {
    [PrimaryKey] public byte Id;
    public string Name = "";
    public int Pressure;                  // 0-1000
    public byte Stage;                    // Calm, Stirring, Wild, Held
    public Timestamp StageSince;
    public ulong HeldBy;                  // champion id or 0
    public string Cause = "";             // last stage change, human-readable: the "why" line
}
[Table(Name = "region_tally")]            // private hot counters, zeroed each pass
public partial class RegionTally {
    [PrimaryKey] public byte RegionId;
    public int Kills; public int Deaths; public int PlayerMinutes; public long LastVisitMicros;
}

// ── events ────────────────────────────────────────────────
[Table(Name = "world_event", Public = true)]
public partial class WorldEvent {
    [PrimaryKey, AutoInc] public ulong Id;
    public byte Template;                 // Hunt, Incursion, Reclaim, Bounty, Caravan, Festival, Rising, ...
    public byte RegionId; public int X; public int Y; public int Radius;
    public byte State;                    // Announced, Active, Won, Lost, Expired
    public int Progress; public int Goal; // shared bar, EVE-incursion style
    public Timestamp StartsAt; public Timestamp EndsAt;
    public ulong ChampionId;
    public string Title = ""; public string Blurb = ""; // from canned text or an approved content card
}
[Table(Name = "event_contribution", Public = true)]
public partial class EventContribution {
    [PrimaryKey, AutoInc] public ulong Id;
    [SpacetimeDB.Index.BTree] public ulong EventId;
    public Identity Player; public int Points;
}

// ── champions ──────────────────────────────────────────────
[Table(Name = "champion", Public = true)]
public partial class Champion {
    [PrimaryKey, AutoInc] public ulong Id;
    public string Name = ""; public string Epithet = "";  // "Grisk the Unbowed"
    public byte BaseKind; public byte Rank;                // 1-5, scales HP and damage from MonsterDefs
    public byte TraitA; public byte TraitB;                // Swift, Thick-hided, Regenerates, Ambusher, Coward...
    public byte HomeRegion; public byte State;             // Lurking, Roaming, Holding, Slain, Retired
    public ulong MonsterId;                                // the live `monster` row while spawned, else 0
    public int PlayersSlain; public int TimesEscaped;
    public Timestamp BornAt;
}
[Table(Name = "champion_memory", Public = true)]           // last ~6 encounters per champion
public partial class ChampionMemory {
    [PrimaryKey, AutoInc] public ulong Id;
    [SpacetimeDB.Index.BTree] public ulong ChampionId;
    public Identity Player; public string PlayerName = "";  // name snapshot for taunts and the chronicle
    public byte Outcome;                                    // SlewPlayer, WasHurtBy, FledFrom, SlainBy
    public Timestamp At;
}

// ── memory of the world ──────────────────────────────────────
[Table(Name = "chronicle", Public = true)]                 // append-only; keep ~500 rows, roll older into weekly summaries
public partial class Chronicle {
    [PrimaryKey, AutoInc] public ulong Id;
    public Timestamp At; public byte Kind; public byte RegionId;
    public ulong EventId; public ulong ChampionId;
    public string Text = "";                                // cause, effect, who, when
}
[Table(Name = "landmark", Public = true)]                  // camps, banners, memorials, graves
public partial class Landmark {
    [PrimaryKey, AutoInc] public ulong Id;
    public byte Kind; public int X; public int Y; public byte RegionId;
    public string Label = "";                               // "Here Grisk fell. Mira, Tob, Ash, and 5 more."
    public Timestamp At; public Timestamp ExpiresAt;        // graves expire; memorials don't
}

// ── LLM content pool (private; only approved text is copied into public rows) ──
[Table(Name = "content_card")]
public partial class ContentCard {
    [PrimaryKey, AutoInc] public ulong Id;
    public byte Kind;                     // ChampionName, EventBlurb, Rumour, ArcLine
    public byte Template; public byte RegionId; public byte Stage; // slots the card fits
    public string Text = "";              // may contain {killer}, {region}, {champion} placeholders
    public byte Source;                   // Canned, Llm
    public byte Status;                   // Pending, Approved, Rejected, Used
    public Timestamp CreatedAt;
}
```

**Per-kill cost:** one `region_tally` update by primary key, plus one `event_contribution` update when an event is active nearby. **Per-pass cost:** about 10 regions, at most 4 events, at most 10 champions and a prune. That is tiny next to `WorldTick`, which decodes 400 monsters five times a second.

Maincloud bills scanned bytes and CPU instructions. The free tier has 2,500 TeV a month, and Pro is $25 for 100,000 TeV ([pricing](https://spacetimedb.com/pricing)). The director should not move that needle, and it costs nothing at all while the world sleeps. **The big lever is `WorldTick` itself while players are online:** it should tick only the monsters near players instead of decoding all 400 every 200 ms. For example, it could look monsters up through an index on a coarse grid cell around each online player. That fix is outside the director, but it goes into Phase 0 (section 11) because the director adds load on top of the tick, and the tick's cost decides how many hours of play the free tier buys.

**Client subscriptions:** `region`, `world_event`, `champion`, `landmark` and the newest ~50 `chronicle` rows are small enough to subscribe to whole. `event_contribution` is filtered to active events (`SELECT * FROM event_contribution WHERE EventId = ...`). Views and visibility filters exist in newer versions but aren't needed at this size ([views](https://spacetimedb.com/docs/functions/views), [RLS](https://spacetimedb.com/docs/how-to/rls)).

---

## 7. The director pass

`DirectorPass` is a plain method, not a reducer. `WorldTick` calls it when `now - director_state.LastPassMicros >= 60 s`, which works out to about once every 300 ticks. This way it inherits the tick's sleep: commit `0d2a8ff` cancels the tick when nobody is online, so the director also stops, and the database stays idle and unbilled. A timestamp check is better than a tick counter here, because a counter would also need resetting when the world wakes. The pass is budgeted so that it can never grow with the number of monsters.

1. **Clock.** Advance `OnlineWorldMicros` by the time since the last pass, **capped at 60 s**. The first pass after a wake must not count the hours the world slept, or every region would jump a stage the moment someone logs in. Prune expired rows on that first pass.
2. **Fold tallies.** For each region, apply the pressure formula (5.2), zero the tally, and update stages using hysteresis and dwell. On a stage change, write a chronicle entry and a System message, and set `Region.Cause`.
3. **Advance events.** Check timers and goals. On a win or loss, apply the consequence from the event's card (pressure change, landmark, champion state), pay rewards from the fixed tables by contribution tier, and write the chronicle entry.
4. **Intent meters.** RimWorld's population intent rises with time since the last arrival and falls when a colonist arrives ([RimWiki: PopulationIntent](https://rimworldwiki.com/wiki/PopulationIntent)). Here, each beat type (champion, incursion, bounty, festival) has a meter that rises with **online player-minutes** and resets when that beat fires. When a meter passes its threshold, the cooldown has passed, and fewer than `max(1, min(4, online / 8))` events are running, the director draws a card that fits the region states. It places the event in a region where players are, or one or two regions away, but never within 14 tiles of a player, matching the spawn rule.
5. **Champions.** A roaming champion is a normal `monster` row with a `champion` row beside it, so `MonsterAct` already moves it. The pass only changes its home and state, and retires champions over their lifetime cap.
6. **Prune.** Expired graves, old contributions, and chronicle rows past the cap (rolled into weekly summary lines).

The pass uses no randomness except `ctx.Rng`, as in the rest of the module, and makes no outbound calls. If the director is disabled, the world plays exactly as it does today.

---

## 8. Catalogue of events and region mechanics

Every event follows the same rules:
- It **scales live** with the players nearby (HP, goal size), and **can be won solo**.
- It pays by **contribution with no tagging** (bronze, silver or gold, with the rule shown in the UI).
- Its rewards sit **at par** with normal hunting plus a cosmetic or title, never far above.
- It **leaves something behind** whether it is won or lost.
- It is triggered by **world state**, never by a fixed public clock.

The common rules come from FFXIV's FATE tiers and scaling ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)), Rift and Warhammer's open, no-grouping participation ([Game Developer: The Public Quest](https://gamedeveloper.com/design/the-public-quest)), GW2's opaque tiers, which taught us to show the rule ([wiki talk](https://wiki.guildwars2.com/wiki/Talk:Dynamic_event)), and the farming of memorised GW2 and WoW cycles ([PC Gamer on Dragon's Stand](https://pcgamer.com/end-of-dragons-gives-guild-wars-2-its-most-challenging-open-world-event-yet), [Dot Esports on the Community Feast timer](https://dotesports.com/?p=1216575), both *(summary)*).

### 8.1 Champion Hunt (Phase 1)
- **Trigger:** a Wild region whose champion intent meter is full.
- **What happens:** a named champion appears at a camp, announced as "Grisk the Unbowed stirs in the East Wild." It is a monster of its base kind with rank-scaled HP and damage and two traits. Its HP scales with the number of players within 20 tiles when the fight starts, re-checked every 30 s. It despawns after 20 online minutes if no one engages it.
- **Won:** region pressure -250, a **memorial landmark** naming the top contributors, and a chronicle line. The champion becomes Slain.
- **Lost:** the champion records who it beat, gains a rank and comes back later with a taunt from memory: "Mira. You ran last time." At rank 3 or higher in a Wild region, it **claims** the region, which becomes Held.
- **Why it works:** Nemesis's payoff is a named enemy who remembers you and says so ([PC Gamer](https://www.pcgamer.com/shadow-of-mordors-nemesis-system-inspired-by-multiplayer-sports), [GamesRadar](https://gamesradar.com/shadow-mordor-nemesis-system-amazing-how-works), *(summary)*). Black Desert shows why fixed windows and a despawn timer stop one group camping a boss ([BDO Adventurer's Guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=83), *(summary)*). Tequatl's rework made failure a real option and paid in cosmetics and titles ([release notes](https://www.guildwars2.com/en/news/release-notes-for-tequatl-rising/)).
- **Shared-world twist:** memory is kept per encounter, not per player. The champion remembers the group, and its taunt names the top one or two names from its last loss *(inferred)*.
- **Patent caution:** see risk R7.

### 8.2 Incursion (Phase 2)
- **Trigger:** a region becomes Held.
- **What happens:** a region-wide bar starts at 100%. **Ordinary kills in that region** push it down, and so do Bounty and Hunt wins there. The bar creeps back up slowly while players are online and away. At 0%, one **climax site** opens: the champion's fortified camp, which needs a few players, scales down for fewer, and stays open for 30 online minutes. Contribution counts across the whole incursion, and the pooled reward (a title plus a cosmetic) pays on the climax kill. No extra monsters spawn at any point.
- **Lost:** if the climax fails, the bar resets to 50%, which is a soft failure.
- **Why it works:** EVE's Sansha incursions use this shape exactly. Influence rises on its own and falls as players run sites, and at 0% one mothership site spawns. Loyalty points pool until it dies, which makes the whole community's effort one goal ([EVE University: Incursions](https://wiki.eveuniversity.org/Incursions)).
- **What to avoid:** EVE spent years fixing "sponging", players who pad a fleet to collect payouts for doing nothing, and tuning reward-to-effort ([EVE University: History of Incursions](https://wiki.eveuniversity.org/History_of_Incursions)). So contribution needs a minimum, and a player must have hit something.

### 8.3 Reclaim and memorial (Phase 2)
- **Trigger:** a won Incursion climax.
- **What happens:** the region's stage drops from Held to Stirring. The camp glyphs become ruins, the banner falls and a **permanent memorial** names everyone who contributed. The chronicle gets a headline.
- **Why it works:** the AC Thistledown memorial was the only lasting trace of the community's effort, and it was also the part people remember ([loresraat](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)). A change feels earned when players choose the outcome and the world visibly stays changed ([Kotaku on Pochven](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477)).

### 8.4 Bounty board (Phase 2; the low-population event)
- **Trigger:** Stirring and Wild regions, with up to three bounties open at once on the castle board.
- **What happens:** shared, multi-day goals such as "Thin the wolves in the West Wild (0/60)" or "Break the goblin camp at the old ford". Any kill of the right kind in the region counts for everyone, and it doesn't matter when. On completion, contributors are paid and region pressure drops.
- **Why it works:** WoW's world quests are skippable, last days and rotate, which eases fatigue ([Blizzard Watch](https://blizzardwatch.com/2016/04/18/legion-first-look-world-quests/), *(summary)*). Asynchronous, collective goals suit a small population, because nobody has to be online at the same moment *(inferred)*.

### 8.5 Caravan (Phase 2 or 3)
- **Trigger:** a Calm region next to a Stirring one.
- **What happens:** a merchant caravan glyph walks from the castle to a Calm region and has to survive the crossing.
- **Won:** an **outpost** stands there for a few online days, with a vendor and a respawn point.
- **Lost:** a wreck landmark is left and the outpost doesn't appear.
- **Effort:** needs NPC pathing, so it is medium effort.
- **Why it works:** escort is one of FFXIV's five FATE types, and an escort fails if the NPC dies ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).

### 8.6 Festival or Boon (Phase 2)
- **Trigger:** a region that has been Calm for a long time.
- **What happens:** a lantern festival in the Meadows, a fairy court in a fairy wood, or a shrine blessing. Players there get bonus XP and a cosmetic, there are lights and music glyphs, and the event lasts about an hour.
- **Why it works:** this is the reward for **keeping** a place calm, so the director isn't only a source of threats. WoW's Community Feast shows that players turn up for a social, non-combat world event, but its fixed 90-minute cycle got memorised ([Dot Esports](https://dotesports.com/?p=1216575), *(summary)*), so here it is triggered by state.

### 8.7 Night of the Risen (Phase 2)
- **Trigger:** night in server time, in a Wild haunted realm.
- **What happens:** the spawn mix in that realm swaps to skeletons and a wraith champion. **The count stays the same.** That makes it a mood change, not a wave. Dawn reverts it.
- **Why it works:** FFXIV gates rare FATEs on weather and on chains of earlier FATEs rather than on schedules ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).

### 8.8 Chain boss (Phase 3)
- **Trigger:** three won events in one region within a few online days.
- **What happens:** a rare world boss (rank 5) is unlocked.
- **Why it works:** FFXIV world bosses need chains of 1 to 6 earlier FATEs ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)). This rewards a group that keeps showing up somewhere, without a public timer.

### 8.9 Server arc (Phase 4)
- **What happens:** a multi-week story with two or three valid end states. For example, "The Hollow King": the haunted woods spread or recede depending on how many Incursions are won there over three weeks. The arc's chapters advance from aggregate outcomes, and the end state permanently changes something on the map, such as a realm's border, a new outpost, or a region renamed in the chronicle.
- **Why it works:** EVE's Triglavian invasion produced a permanent region, and its lessons are to let players decide the outcome and never lock the participants out of the result ([Kotaku](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477), [forum quote of CCP](https://forums.eveonline.com/t/how-ccp-screwed-over-half-the-participants-in-the-triglavian-invasions-chapter-3/274170)). Asheron's Call shows the cost of overriding the players' result ([loresraat](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)).
- **Authorship:** the owner writes the arc skeleton (the chapters and the branches). The director advances it, and the LLM writer may voice it.

### 8.10 Ambient mechanics (no event, always on)
- **Graves.** A grave glyph on the tile where a player died, with a canned epitaph naming the killer. Graves expire after a day, and there are at most 200. This is the cheap Dark Souls cue that the world is populated and dangerous ([GamesRadar](https://www.gamesradar.com/au/how-demons-souls-became-one-of-playstations-toughest-yet-most-rewarding-challenges), *(summary)*).
- **Region tint and glyph swaps** for each stage (section 9).
- **Rumours** from the town herald, templated from real `region` and `champion` rows: "They say the wolves are back in the West Wild." Templated rumours come first, and LLM rumours come in Phase 3.

### 8.11 Deliberately not in the deck
- Wave defence (New World's 8-wave fort invasions ([New World](https://www.newworld.com/en-us/news/articles/fight-the-world-invasions))).
- Spawn storms like WoW's Primal Storms ([Ginx](https://ginx.tv/en/world-of-warcraft/dragonflight-primal-storms-rewards-gear-upgrades-toy), *(summary)*).
- Any rise in monster count.
- Anything that intrudes on the castle.

---

## 9. Readability: how players learn what changed and why

The rule is **cause, effect, who, when** on every change *(inferred, from the Sylvester and Koster points in pillar 3)*. The tools below are ranked by value for the effort:

1. **Event beacon plus an edge-of-screen pointer** with distance. The beacon is a tall pulsing glyph column with a type icon (sword for a hunt, banner for an incursion, cart for a caravan, lantern for a festival), and the pointer sits at the screen edge. A walk-in radius means "you're in". FFXIV's model is a type icon plus a radius circle, and you join by walking in ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).
2. **One-line world announcements** on the existing System channel, plus a short banner at the top of the screen: "Grisk the Unbowed stirs in the East Wild."
3. **A region tint per stage:** warm for Calm, neutral for Stirring, cool for Wild, bruised for Held. It can be read from a distance, and the client's `Lighting.ts` already varies by region.
4. **Glyph swaps**, not only colour: stumps, rubble, banners, camp fires, ruins and memorial stones. This keeps the stages readable for colour-blind players.
5. **The why line.** `Region.Cause` is shown on the minimap tooltip and on region entry: "Wild, because no one has hunted here in 3 hours. 2 more bounties will calm it." Showing the next threshold invites action *(inferred)*.
6. **The chronicle board in the castle**, newest first, with named contributors, plus a herald NPC who reads the top line to players arriving in town. This is the in-world form of Caves of Qud's journal of found histories ([Qud wiki](https://wiki.cavesofqud.com/wiki/Sultan_history)) and of EVE's player-kept history ([Engadget](https://www.engadget.com/2013/03/03/eve-evolved-making-eve-history/)).
7. **Visible contribution tiers with the rule stated**, unlike GW2's opaque gold and silver ([wiki talk](https://wiki.guildwars2.com/wiki/Talk:Dynamic_event)).
8. **Graves and memorials** (8.10, 8.3).
9. **Champion taunts from memory**, as nameplate speech plus a chat line.
10. **Rumours** from the herald and from vendors (8.10, then the LLM in Phase 3).

---

## 10. The LLM writer (Phase 3, optional)

**Placement:** an external worker process, not a reducer. A small Node/TypeScript script in the repo uses the SpacetimeDB client SDK with its own identity listed in `director_admin`.
- It reads which card slots run low (for example, champion names for haunted wolves, or Wild rumours for the East Wild).
- It sends one **batch** request per night.
- It writes the results through an admin-only reducer, `SubmitContentCards`.

This keeps API keys out of the module, needs no SpacetimeDB upgrade, and puts no call to an LLM on any player's path. In-module procedures (after a 2.x upgrade) are an option later, not a requirement ([procedures docs](https://spacetimedb.com/docs/functions/procedures)).

**Safety rules:**
1. **No player text in any prompt.** The prompt contains region ids, stages, champion kinds and traits, and enum outcomes. Player names appear only as placeholders (`{killer}`), filled in by the server after approval. Prompt injection then has nothing to work with.
   - Spotlighting cut injection success from over 50% to under 2% in Microsoft's tests ([arXiv 2403.14720](https://arxiv.org/pdf/2403.14720)), but leaving player text out entirely is stronger.
   - In one study, an NPC with a system-level ban still leaked its secret to 3 of 30 attempts ([arXiv 2508.19288](https://arxiv.org/abs/2508.19288v1)).
2. **The LLM proposes text, the code decides everything else.** The output is schema-constrained JSON: text slots plus enums from allow-lists. It contains no numbers, coordinates or rewards. The module checks length, character set, duplicate names, banned words and that every id exists. Anything that fails falls back to canned text. The pattern is a symbolic world state rendered to text by the model ([IVIE, arXiv 2606.13348](https://arxiv.org/pdf/2606.13348)), with retry-until-valid and canon checks ([arXiv 2601.23206](https://arxiv.org/html/2601.23206)). Structured outputs enforce the schema but not lengths, so the length checks belong in our code ([Anthropic structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)).
3. **Review.** Rumours auto-approve after the filters pass. Champion names and arc lines wait in an approval queue (an admin-only `/cards` command or a small admin page). A kill switch (`LlmEnabled`) and a daily token cap sit in `director_state`.
4. **Cost.** Claude Haiku 5.5 costs $0.10 per million input tokens and $0.50 per million output tokens, and half that through the Batches API ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)). The estimate for 50 event blurbs, 200 rumours and 10 champions a day is about 350K input and 34K output tokens, which comes to **about $0.03 a day in batch**, roughly a dollar a month. Even the priciest small model the researchers checked stays under about $12 a month. Cost is not the constraint. Player reception is.
5. **Reception.** Where Winds Meet's LLM NPCs were talked into fake pregnancies and into completing quests without the work ([PC Gamer](https://www.pcgamer.com/games/rpg/wuxia-mmo-where-winds-meet-is-full-of-ai-chatbot-npcs-and-people-are-doing-all-the-standard-obscene-stuff-to-them-i-made-him-think-that-my-character-was-pregnant-with-his-child), [Outlook Respawn](https://respawn.outlookindia.com/gaming/gaming-news/where-winds-meet-ai-exploit-lets-players-skip-quests), *(summary)*). Some players refuse games that use AI at all ([PCGamesN](https://www.pcgamesn.com/where-winds-meet/reception-ai-chatbots), *(summary)*). AI Dungeon's 2021 moderation crisis is the other warning ([The Register](https://www.theregister.com/2021/10/08/ai_game_abuse/)). Both point the same way: **no free chat with a model, no model output that can grant anything, and an open decision on labelling** (open question 4).

---

## 11. Phases

Sizes are relative (S, M, L), not time estimates.

### Phase 0: groundwork (S)
- `RegionAt` in C# and TypeScript, with a parity test.
- The `region` and `region_tally` tables. Tally bumps in `PlayerAttack` and `KillPlayer`.
- A `DirectorPass` that only folds tallies, called from `WorldTick` once a minute (no schedule table of its own).
- **Tick cost first:** make `WorldTick` touch only the monsters near online players, then read the Maincloud dashboard before and after (TeV an hour, with one player and with a few online). Today the full decode costs about 9M wasm instructions a tick. Do this before the director adds anything.
- `/region` debug command: stage, pressure, cause.
- The `chronicle` table, and a plain chronicle list in the HUD.
- **Done when:** walking around shows the region name, and the pressure numbers move as expected over an evening's play.

### Phase 1: the smallest fun slice (M)
- **Six regions** (the Meadows, four Wilds, the south-west haunted wood, the one realm fully inside monster range) with three stages: Calm, Stirring and Wild.
- A **spawn-mix table** per stage, the **tint** per stage and one **camp glyph** for Wild.
- **The Champion Hunt (8.1)**: canned name and epithet lists (for example, 40 names by 20 epithets), two traits, rank 1 to 3, memory and taunts, a memorial on a win, and a rank-up and return on a loss.
- A beacon with an edge-of-screen pointer, an announcement, contribution tiers shown in the UI, and a chronicle line.
- The world sleeps when nobody is online.
- **Done when** two players on a quiet evening see, without being told, that the East Wild has turned and a champion is up. They walk there by the pointer, win or lose, and the outcome is visible the next time they pass. **Measure** event turnout, the win rate and how often regions change stage, and tune from that.

### Phase 2: a world with stakes (L)
- The Held stage, the **Incursion bar** and the **Reclaim and memorial** (8.2, 8.3).
- **The Bounty board** (8.4), **Festival** (8.6) and **Night of the Risen** (8.7).
- Intent meters for all beat types.
- Graves, and the herald with templated rumours.
- The `/region` why line on the minimap.

### Phase 3: voice (M)
- **The LLM writer worker** (section 10): rumours first, then champion names behind approval.
- **The Caravan** (8.5) and **the chain boss** (8.8).

### Phase 4: history (L)
- **Server arcs** with branching, permanent end states (8.9).
- Weekly chronicle summaries.
- Optional: the SpacetimeDB 2.x upgrade, if procedures or views become worth it.

---

## 12. Risks

| # | Risk | What reduces it |
|---|---|---|
| R1 | **Nobody notices.** The UO ecology lesson ([Koster](https://www.raphkoster.com/?p=46439)) | The readability list is part of Phase 1, not polish. Measure whether players reach events without being told |
| R2 | **Low population.** Events that can't be finished; a world that rots overnight | Live scaling, solo-winnable events, online-time drift, asynchronous bounties (WAR lesson, 8.4) |
| R3 | **Farming and fatigue.** Memorised cycles, reward-per-hour races | State triggers instead of clocks; rewards at par plus cosmetics; per-player reward cooldown for each champion |
| R4 | **Exploits.** Letting regions go Wild on purpose; sponging; kill-stealing | Calm regions pay too (festivals); contribution needs real hits; no tagging, so nothing to steal |
| R5 | **Griefing by the director.** A champion walking into new players | Champions never enter Calm regions, the Meadows or the castle; the Meadows cap at Stirring; open question 5 on death cost |
| R6 | **Overruling the players.** Breaking trust the way Asheron's Call did on Thistledown | Every outcome branches into a valid world, and the director has no "plot must happen" override |
| R7 | **The Nemesis patent.** US 10,926,179 B2 (Warner Bros, granted February 2021, adjusted expiry about August 2036). Its core describes a game event with one NPC persistently changing the parameters of another NPC, in a hierarchy with promotions ([Google Patents](https://patents.google.com/patent/US10926179B2/en)). The claims text was not read | Phase 1 keeps memory **self-only**: a champion's own rank changes from its own fights, and no NPC changes another NPC. There is no orc-style hierarchy and no succession. Get a patent attorney to read the claims before building anything where one NPC's fate changes another's. This is not legal advice |
| R8 | **LLM harm or backlash.** Injection, offensive output, players who dislike AI | Section 10 rules; Phase 3 is optional; canned text is always the fallback |
| R9 | **Migration on 1.3.** A schema change that needs a wipe on the live database | New tables only; check the publish plan on a scratch database before Maincloud |
| R10 | **Tuning cost.** Most of the work is numbers | Phase 0 debug view; constants kept in one file; read the chronicle as a log to tune from |
| R11 | **Thin rewards.** Gold, potions and XP are all there is today | Titles and cosmetic name colours are cheap first rewards; open question 6 |
| R12 | **Hosting cost.** Maincloud bills CPU. The old tick spent about 80 TeV an hour on an empty world (the free tier is 2,500 TeV a month). The tick is still the main cost while players are online | The director runs inside `WorldTick`, so it sleeps when the world does, and it never has a schedule of its own. Phase 0 cuts the tick to monsters near players, measured on the dashboard. Each phase checks TeV an hour before it ships |

---

## 13. Open questions for the owner

1. **Does the world change while nobody is online?** The recommendation is no: drift runs on online time only.
2. **How permanent is change?** The recommendation is reversible region stages plus permanent memorials, chronicle entries and arc end states. The alternative is regions that can be lost for good, Pochven-style.
3. **Is the director a visible character?** Options are an in-world steward with a name (a Cardinal homage, a "Warden" or the herald's voice) or invisible machinery.
4. **Use an LLM at all, and label it?** Phase 3 is optional. If yes, should generated text be marked, and who approves the champion and arc cards?
5. **Death cost during events.** Dying costs half your gold today. Should deaths to champions or in events be softer to encourage joining?
6. **Event rewards.** Which rewards should events pay: titles, name colours, glyph cosmetics, extra gold or XP? Are new item types in scope?
7. **The Nemesis patent.** Accept the self-only memory design, or consult counsel before Phase 1?
8. **Regions.** Is the list in 5.1 right, and should the names be the owner's?
9. **The two far realms.** Should the monster range grow to cover the north-east haunted wood and the north-west fairy wood, or should they stay quiet places until an arc opens them?
10. **SpacetimeDB 2.x.** Nothing here needs it. Is the upgrade wanted for other reasons, which would change where the LLM writer lives?
11. **Arcs.** Should the owner write the arc skeletons, with the director branching and the LLM voicing them? Or should arcs be generated too?

---

## Sources by angle

- **Theme-park events:** GW2 ([Tequatl notes](https://www.guildwars2.com/en/news/release-notes-for-tequatl-rising/), [map metas](https://wiki.guildwars2.com/wiki/Map_meta_event), [Engadget critique](https://www.engadget.com/2012/08/28/a-critical-look-at-guild-wars-2/)), Rift ([Engadget](https://www.engadget.com/2011/07/13/enter-at-your-own-rift-are-rifts-in-danger-of-collapsing/), [PC Gamer interview](https://www.pcgamer.com/rift-executive-producer-scott-hartsman-explains-how-dynamic-content-drives-the-world-of-telara)), Warhammer ([Ten Ton Hammer](https://www.tentonhammer.com/articles/war-public-quests-hey-where-is-everybody)), WoW ([Blizzard Watch](https://blizzardwatch.com/2016/04/18/legion-first-look-world-quests/), [PC Gamer on BfA](https://www.pcgamer.com/how-is-world-of-warcraft-battle-for-azeroth-holding-up-one-month-after-launch)), FFXIV ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)), New World ([invasions](https://www.newworld.com/en-us/news/articles/fight-the-world-invasions)), and [Game Developer: The Public Quest](https://gamedeveloper.com/design/the-public-quest).
- **Sandbox worlds:** EVE ([Incursions](https://wiki.eveuniversity.org/Incursions), [History of Incursions](https://wiki.eveuniversity.org/History_of_Incursions), [Kotaku on Pochven](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477)), Asheron's Call ([Live Event](https://loresraat.org/wiki/Live_Event), [Shard of the Herald](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)), Ultima Online ([Publish 109](https://uo.com/?p=2094)), Star Wars Galaxies ([MassivelyOP on GDC 2021](https://massivelyop.com/2021/07/23/gdc-2021-star-wars-galaxies-was-a-complex-game-of-corporate-greed-and-fan-love/)), Black Desert ([world bosses](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=83)) and Albion ([dev note](https://devtrackers.gg/albion/p/aa1acc37-changes-for-guild-season-13)).
- **Simulation and story:** [DF Legends](https://dwarffortresswiki.org/legends), [Koster on UO ecology](https://www.raphkoster.com/?p=46439), [Qud history talk](https://gdcvault.com/play/1025379/Procedurally-Generating-History-in-Caves), [RimWorld storytellers](https://rimworldwiki.com/wiki/AI_Storytellers), [Nemesis patent](https://patents.google.com/patent/US10926179B2/en), [Sylvester, The Simulation Dream](https://gamedeveloper.com/design/the-simulation-dream).
- **LLMs:** [Generative Agents](https://arxiv.org/abs/2304.03442), [arXiv 2601.23206](https://arxiv.org/html/2601.23206), [arXiv 2604.25482](https://arxiv.org/pdf/2604.25482), [spotlighting](https://arxiv.org/pdf/2403.14720), [OWASP prompt injection](https://cheatsheetseries.owasp.org/cheatsheets/LLM%5FPrompt%5FInjection%5FPrevention%5FCheat%5FSheet.html), [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing).
- **Stack:** [schedule tables](https://spacetimedb.com/docs/tables/schedule-tables), [procedures](https://spacetimedb.com/docs/functions/procedures), [upgrade to 2.0](https://spacetimedb.com/docs/upgrade), [automatic migrations](https://spacetimedb.com/docs/databases/automatic-migrations), [Maincloud](https://spacetimedb.com/docs/how-to/deploy/maincloud), [pricing](https://spacetimedb.com/pricing).

**Not found, so not cited:**
- The GW2 GDC dynamic events talk (unreadable).
- Rift's timer numbers.
- Developer talks on WoW Assaults and Tormentors.
- Dark Tides in UO.
- The Nemesis patent claims text.
- Details of Qud's sultan structure.
- Whether Maincloud allows module HTTP.
