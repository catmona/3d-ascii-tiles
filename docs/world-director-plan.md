# World director plan (November 30, 2026)

This is the design plan for Wanderers' "world director", the system that keeps the shared world changing for everyone. It builds on [ai-director-research.md](ai-director-research.md), the first research pass, and does not repeat it. Nothing here is built yet.

**Setting:** [metal-gods-adaptation.md](metal-gods-adaptation.md) proposes the story this director serves: androids, a hostile nature, and the AI Frigg as the herald.

**Status:** the plan was revised the same day after a hostile review (three reviewers, checked against the `multiplayer` code). The owner accepted the recommendations and settled the open forks; section 13 records each decision.

**The constraint everything follows:** Wanderers is an MMO, not a survival game. There are no hordes, no waves and no stress pacing. The director never adds monsters to raise tension. Instead it changes **who lives where**, **what is happening** in the world and **what the world remembers**.

**How sources are marked.** Six research agents ran on November 30, 2026. Many publisher pages refused automated reads, so some claims rest on search summaries rather than a full read; those are marked *(summary)*. Anything marked *(inferred)* is design reasoning, not a source.

---

## 1. The recommendation in one page

Build a **rule-based director inside the SpacetimeDB module**. It runs once a minute from inside `WorldTick`, so it sleeps whenever the world sleeps. It uses no LLM: every name, line and rumour comes from authored lists and templates.

1. **Regions with a memory.** The map is split into named regions: the castle, the meadows, four compass wilds, and later the realms the client already grows. Each region has one **pressure** value.
   - Pressure rises slowly when players leave the region alone and falls when they hunt there.
   - Pressure moves the region through visible stages: Calm, Stirring, Wild, and later Held.
   - The stage changes **which** monsters spawn there and what the land looks like, but never **how many** monsters there are. `MonsterTarget` stays 400.
2. **Public events that anyone can walk into.** Every event scales with the players nearby, can be won solo, pays by contribution with no tagging, and leaves something visible behind whether it is won or lost.
3. **Named champions with memory.** A Wild region can produce a champion with a name, an epithet, a rank and a short memory of who fought it. A champion that wins grows and comes back to taunt the group that lost. A champion that falls gets a memorial naming its slayers.
4. **A herald and a chronicle.** A named herald in the castle is the director's face, a nod to Cardinal. The herald speaks every announcement and stands at a chronicle board, where every change is written as a fact with its cause and the names of the players involved.

**The smallest slice that is fun (Phase 1):**
- **Five regions:** the Meadows and four Wilds.
- **Three stages:** Calm, Stirring and Wild, each with its own tint and spawn mix.
- **One event, the Champion Hunt**, at ranks 1 and 2:
  - a herald announcement;
  - a beacon with an edge-of-screen pointer;
  - contribution tiers;
  - a title and a memorial for the slayers.
  - If the champion wins, it returns later one rank higher and names the players it beat.

That one loop already delivers "the world reacts to what we did" and "something is happening that I can walk to".

**What comes last:** group-driven story arcs, the owner's fourth ask, arrive in Phase 4, because they are built from the events and champions of the earlier phases. Until then, the champion that remembers the group that lost to it is the early form of a story a group carries.

**First, outside the director:** cut the cost of `WorldTick` while players are online (section 11, Prerequisite). It is the biggest hosting cost today.

---

## 2. Design pillars

1. **The world is the protagonist, not the player's pulse.** The director acts on places, factions and champions, never on one group's stress level. The monster count is fixed; only the mix and the landmarks change.
2. **Facts first, story second.** The simulation records what happened, and the explanation is written afterwards.
   - This is how Caves of Qud makes procedural history convincing: events first, then explanations that make them fit ([Game Developer on Grinblat and Bucklew's talk](https://www.gamedeveloper.com/design/video-procedurally-generating-history-in-i-caves-of-qud-i-), [PCG paper](https://pcgworkshop.com/archive/grinblat2017subverting.pdf)).
   - Dwarf Fortress does the same with one event log, linked to figures and sites, that every view reads ([DF wiki: Legends](https://dwarffortresswiki.org/legends), [Historical figure](https://dwarffortresswiki.org/Historical_figure)).
3. **Every hidden value has a visible tell, and every tell has a stated cause.**
   - Tynan Sylvester argues that a system players cannot form a mental model of might as well be a random number generator ([The Complexity Fallacy](https://gamedeveloper.com/design/the-complexity-fallacy)).
   - Raph Koster makes a similar point: twelve hidden levels shown through three animations read as three levels ([Koster blog](https://www.raphkoster.com/?p=2486), *(summary)*).
   - Ultima Online's ecology is the cautionary tale of a simulation built and never seen ([Koster on the UO ecology](https://www.raphkoster.com/?p=46439)).
4. **Players decide where and whether.**
   - EVE's Triglavian invasion let fighting decide which systems fell, and the result, the Pochven region, is still there ([Kotaku](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477)). The criticism was that players picked only *where*, not *whether* ([forum, player opinion](https://forums.eveonline.com/t/how-ccp-screwed-over-half-the-participants-in-the-triglavian-invasions-chapter-3/274170)).
   - In Asheron's Call, Thistledown's players held the Shard of the Herald, and the developers buffed the attackers by 12,000% to keep the plot on schedule ([loresraat](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)).
   - So the director must never overrule a community win, and every outcome branches into a playable world.
5. **It works with one player and with a hundred.**
   - Warhammer Online's public quests had fixed requirements, and two months after launch they were ghost towns that could not be finished ([Ten Ton Hammer](https://www.tentonhammer.com/articles/war-public-quests-hey-where-is-everybody), *(summary)*).
   - FFXIV's FATEs scale HP and spawns with the number of participants ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).
   - Every event here scales live, and the world pauses when nobody is online (see 4.3).
6. **Change is real, failure is soft.**
   - Guild Wars 2's "persistent, not permanent" events were read as an illusion of change ([Engadget critique, 2012](https://www.engadget.com/2012/08/28/a-critical-look-at-guild-wars-2/), *(summary)*).
   - Rift's rifts had "no stakes" and were skipped once their rewards fell behind ([Engadget, 2011](https://www.engadget.com/2011/07/13/enter-at-your-own-rift-are-rifts-in-danger-of-collapsing/)).
   - So the director's changes stay until players change them back.
   - Failure costs something visible but recoverable, like New World's downgraded upgrades with no lost land ([New World](https://www.newworld.com/en-us/news/articles/fight-the-world-invasions)) or FFXIV's consolation bonus for a FATE that fails late ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).
7. **Bounded, boring to run, free when empty.**
   - The director has a fixed cost per pass and one cheap table update per kill. It does nothing while nobody is online.
   - It automates what Asheron's Call and Ultima Online needed staff for. AC's live events fell from about ten a year to zero when the team shrank ([loresraat: Live Event](https://loresraat.org/wiki/Live_Event)), and UO moved champion spawns to dynamic locations in 2020 ([UO Publish 109](https://uo.com/?p=2094), *(summary)*).

**On Cardinal.**
- **The fiction:** in Sword Art Online, Cardinal is one engine that runs NPCs, keeps the balance, monitors players and generates quests with no human upkeep ([SAO wiki](https://swordartonline.fandom.com/wiki/Cardinal_System)). Nothing in the research says how it would actually work.
- **What this plan takes from it:** Cardinal as a goal, **one steward with authority over the shared world**, given a face as the herald.
- **What it builds that steward from:** proven parts.
  - RimWorld-style timers for when beats happen;
  - EVE-style shared progress bars;
  - Nemesis-style memory;
  - Qud-style lore written after the facts.
- **What it does not do:** invent new mechanics. No shipped system does that well.

---

## 3. What exists today (fits the plan around the code)

Code references are to the `multiplayer` branch as of commit `0ab459f`.

- **Tick.**
  - `WorldTick` runs every 200 ms from a scheduled interval row ([Tick.cs](../server/Tick.cs)).
  - Every tick it decodes every monster and player into lists. Monsters act only within 28 tiles of an online player (`MonsterWakeRadius`, [Monsters.cs](../server/Monsters.cs)), but the scan itself still covers all 400 rows.
  - It keeps a lazily created single-row `world_clock` (`Find(0) ?? Insert(...)`). The director copies that pattern (section 6).
- **The world sleeps (commit `0d2a8ff`).** When no player is online, `WorldTick` deletes its own `tick_schedule` row and returns. `WakeWorld()` in `ClientConnected` inserts it again, and it runs before the player is marked online in the same reducer, so there is no race.
- **Tick cost.** These figures come from the live Maincloud dashboard, as reported by the deployment session:
  - The free tier is 2,500 TeV a month.
  - Before the sleep fix, an empty world used about 80 TeV an hour, which would spend the whole month's free tier in about 31 hours.
  - 95% of that was CPU, mostly `new List<Monster>(ctx.Db.monster.Iter())` decoding every monster on every tick, about 9M wasm instructions per tick.
  - An empty world now costs almost nothing, and **the director must keep it that way.**
- **Monsters.**
  - There are seven kinds. Each kind's stats come from a per-kind definition (`Def(m)`).
  - `PickKind` chooses by straight-line distance from spawn only.
  - Spawns fall inside a **square** 200 tiles each way from spawn (503, 545), never within 14 tiles of a player, with a target population of 400.
  - Nothing despawns monsters. A row is only deleted when a player kills it ([Combat.cs](../server/Combat.cs)).
- **Combat.**
  - A kill pays gold, maybe a potion, and XP.
  - A player's death costs half their gold and respawns them at the shrine.
  - A troll kill already makes a system message.
- **Chat.**
  - One `message` table, capped at 300 rows, with a `System` channel ([Chat.cs](../server/Chat.cs)). Announcements can use it from day one.
  - Every insert past the cap iterates the whole table to find the oldest rows. That is a small existing cost, which more announcements make a little worse (R12).
- **Names.** `ValidateName` checks only length and characters: there is no word filter and no rename cooldown ([Players.cs](../server/Players.cs)). This matters once names go on memorials (R13).
- **Map.**
  - The server holds only the seed. The client grows the 1024 x 1024 map, including **four realms** at fixed offsets from the map centre ([src/map/TileMap.ts](../src/map/TileMap.ts)).
  - Measured against the spawn square:
    - the **south-west haunted wood** (about 141 tiles from spawn) and the **east fairy wood** (about 175) are mostly inside it, with their outer edges past it;
    - the **north-east haunted wood** (about 362) and the **north-west fairy wood** (about 365) lie wholly outside it, so no monsters live there.
  - The client's `Lighting.ts` uses the region only to style ambient motes, so the stage tints in section 9 are new client work.
- **Stack.**
  - SpacetimeDB **1.3** C# module ([StdbModule.csproj](../server/StdbModule.csproj)) on Maincloud. Tables are nested classes inside `public static partial class Module` ([Tables.cs](../server/Tables.cs)).
  - Moving to 2.x is a breaking upgrade: `Name=` becomes `Accessor=`, there is a new WebSocket protocol, and the TypeScript client SDK must move with it ([upgrade guide](https://spacetimedb.com/docs/upgrade)).
  - **Nothing in this plan needs the upgrade.**

---

## 4. What the director knows and controls

### 4.1 Inputs (what it can see)

| Input | Source | Notes |
|---|---|---|
| Kills by monster kind, per region | `region_tally`, bumped in `PlayerAttack` on a kill | One update by primary key per kill |
| Player deaths, per region | `region_tally`, bumped in `KillPlayer` | |
| Player presence, per region | The director pass places each online player in a region | Measures presence, not just violence |
| Online player count | `player.Online` | Sets event scaling |
| Event outcomes and contributions | `world_event`, `event_contribution` | |
| Champion records | `champion`, `champion_memory` | |

**What it never sees:** chat text, or anything about an individual player beyond event credit and champion memory.

### 4.2 Outputs (what it can change)

| It controls | Within these limits |
|---|---|
| Region pressure and stage | A 30-minute minimum dwell per stage, so regions don't flicker |
| Spawn mix per region (`PickKind`) | The total monster count, the spawn rate and the 14-tile no-spawn ring around players stay as they are |
| Landmarks: memorials (Phase 1), camps, banners and graves (Phase 2) | Glyph and tint changes drawn by the client from region and landmark rows |
| Public events: start, place, scale, resolve | One at a time in Phase 1; never inside the castle or the Meadows |
| Champions: create, roam, rank up, retire | At most one alive at a time in Phase 1; rank 1 or 2 in Phase 1, up to 5 later; never enters the Meadows or the castle |
| Chronicle entries and herald announcements | Text from authored templates |
| Rewards | Titles from a fixed list; normal kill gold and XP. **Never** sets amounts itself |

**What it never touches:** damage formulas, XP curves, player stats, the monster cap, or rewards outside the list.

### 4.3 Low population: the world sleeps

- **Every director clock is online world-time, not wall-clock time.** This covers pressure drift, stage dwell, event timers and champion lifetimes. `director_state.OnlineWorldMicros` only advances while `WorldTick` runs, and `WorldTick` stops when nobody is online.
- **The result:** an empty server at 3 AM does not wake to every region gone Wild and every event expired *(inferred from the WAR and GW2 experience above)*. Timers stored in wall-clock time would expire during a sleep and resolve as losses on the first pass after a wake, so none are.

---

## 5. Region state model

### 5.1 Regions

`RegionAt(x, y)` is a pure function written once in C# and once in TypeScript. A parity test checks that the two agree, the same way `tests/parity.test.ts` keeps `MonsterKind` and `ENEMIES` in sync today. The realm circles are fixed offsets from the map centre, not seed-dependent, so the server can compute them.

| Id | Region | Shape | Phase | Director role |
|---|---|---|---|---|
| 0 | Castle | Safe radius plus a margin | 0 | Never changes. Holds the herald and the chronicle board |
| 1 | The Meadows | Within 40 tiles of spawn | 1 | Starter area. Pressure is capped below Wild |
| 2-5 | North, East, South and West Wilds | The rest of the spawn square, split by compass sector | 1 | Full stage range |
| 6-7 | South-west haunted wood, east fairy wood | The client's realm circles; they take precedence over the sectors | 2 | Full stage range, with haunted and fairy variants |
| 8-9 | North-east haunted wood, north-west fairy wood | The client's realm circles | Later | Quiet, with no monsters, until an arc opens them (decision 9) |

Named regions beat a grid, because players can name them in chat, the chronicle can say "the East Wild", and each realm already has its own look *(inferred)*.

### 5.2 Pressure and stages

Pressure is an integer from 0 to 1000 per region. Each pass applies:

```
pressure += neglect_rate * min(online minutes since a player was last here, cap)      // slow rise
pressure -= kill_weight * min(kills here this pass, kill_cap)                          // hunting calms it, capped per pass
pressure -= event_bonus on an event won here; += event_penalty on an event lost here
pressure clamped to [0, ceiling(region)]                                               // the Meadows' ceiling is below Wild
```

| Stage | Pressure | What changes, visibly |
|---|---|---|
| **Calm** | below 200 | Softer spawn mix. A warmer tint |
| **Stirring** | 200 to 500 | Normal mix. A neutral palette |
| **Wild** | above 500 | Tougher mix: more wolves, skeletons and trolls. One camp glyph. A cooler tint. A champion can appear |
| **Held** (Phase 2) | Not set by pressure: a champion of rank 3 or higher that wins in a Wild region claims it | A champion's banner. The Incursion bar (8.2). Reverts on a Reclaim (8.3) |

- **Dwell instead of hysteresis.** A region changes stage only when pressure is past a boundary at pass time **and** it has spent 30 online minutes in its current stage. That one rule is enough to stop flicker.
- **Every stage change writes one chronicle entry with its top cause,** such as "The East Wild grew wild: no one has hunted there in 3 hours." or "The Meadows calmed: Mira, Tob and 4 others cleared 120 monsters." The herald announces it on the System channel.
- **The kill cap keeps one player from pinning a region at Calm by farming it.** Calm regions earn their own reward in Phase 2: a festival or boon (8.6). That way letting regions go Wild on purpose isn't the best strategy.
- **The equilibrium with few players is intended.** With two players online, the regions they don't visit drift to Wild and stay there. That is the "neglect" the owner asked for: the world they don't tend grows wild. It is still safe, because the Meadows can't go Wild, and champions only appear where players are (section 7, step 4).

The spawn-mix shift is a small change to `PickKind`: one table per stage of weights by kind, looked up through the region's stage. RimWorld's storytellers also read colony state to pick what to offer ([RimWiki](https://rimworldwiki.com/wiki/AI_Storytellers)), but here the state picks **which** creatures spawn, not **how many**.

---

## 6. Data model (SpacetimeDB 1.3, C#)

**Rules:**
- **New tables only,** so no columns are added to `monster` or `player`. A comment in Tables.cs already notes that columns can't be dropped without a wipe. Check every publish plan on a scratch database before Maincloud (R9).
- **Follow the existing style.** These classes go inside `public static partial class Module`, in the `[Table(Name = ...)]` style of [Tables.cs](../server/Tables.cs).
- **Seed lazily.** `Init` runs only on the first publish, so it never runs on the live database. Every single-row or fixed-row table is created on first use, the way `world_clock` is (`Find(id) ?? Insert(...)`). The first pass creates any missing `region` and `region_tally` rows.
- **Keep hot counters private.** The pass folds them into public rows once a minute, so a kill doesn't broadcast a region update to every client.
- **No schedule table of its own** (section 7).

**Phase 1 tables:**

```csharp
// All inside: public static partial class Module { ... }

[Table(Name = "director_state")]          // private, single row, created on first use
public partial class DirectorState {
    [PrimaryKey] public uint Id;
    public long LastPassMicros;           // wall clock: WorldTick runs a pass when 60 s have passed since this
    public long OnlineWorldMicros;        // online world-time: every director timer is measured on this
    public long NextChampionAt;           // online world-time when the next Champion Hunt may start
}

[Table(Name = "region", Public = true)]   // ~6 rows, updated at most once per pass
public partial class Region {
    [PrimaryKey] public byte Id;
    public string Name = "";
    public int Pressure;                  // 0-1000
    public byte Stage;                    // Calm, Stirring, Wild (Held from Phase 2)
    public long StageSinceWorld;          // online world-time
    public string Cause = "";             // the last stage change, human-readable: the "why" line
}
[Table(Name = "region_tally")]            // private hot counters, zeroed each pass
public partial class RegionTally {
    [PrimaryKey] public byte RegionId;
    public int Kills; public int Deaths; public long LastVisitWorld;
}

[Table(Name = "world_event", Public = true)]
public partial class WorldEvent {
    [PrimaryKey, AutoInc] public ulong Id;
    public byte Template;                 // Hunt in Phase 1
    public byte RegionId; public int X; public int Y; public int Radius;
    public byte State;                    // Active, Won, Lost, Expired
    public long EndsAtWorld;              // online world-time
    public ulong ChampionId;
    public string Title = "";             // from authored templates
}
[Table(Name = "event_contribution", Public = true)]  // small; pruned when its event resolves
public partial class EventContribution {
    [PrimaryKey, AutoInc] public ulong Id;
    [SpacetimeDB.Index.BTree] public ulong EventId;
    public Identity Player; public int Damage;
}

[Table(Name = "champion", Public = true)]
public partial class Champion {
    [PrimaryKey, AutoInc] public ulong Id;
    public string Name = ""; public string Epithet = "";  // "Grisk the Unbowed", from authored lists
    public byte BaseKind; public byte Rank;                // 1-2 in Phase 1
    public byte Trait;                                     // Swift, Thick-hided, Regenerates...
    public byte HomeRegion; public byte State;             // Waiting, Active, Slain
    [Unique] public ulong MonsterId;                       // the live `monster` row while active, else 0
    public string Taunt = "";                              // rendered from private memory, names filled in
}
[Table(Name = "champion_memory")]                          // private: last ~6 encounters per champion
public partial class ChampionMemory {
    [PrimaryKey, AutoInc] public ulong Id;
    [SpacetimeDB.Index.BTree] public ulong ChampionId;
    public string PlayerName = "";                          // a snapshot, so a later rename doesn't rewrite history
    public byte Outcome;                                    // SlewPlayer, SlainBy, Escaped
}

[Table(Name = "chronicle", Public = true)]                 // rolling 100 rows
public partial class Chronicle {
    [PrimaryKey, AutoInc] public ulong Id;
    public long AtMicros; public byte RegionId;
    public string Text = "";                                // cause, effect, who, when
}
[Table(Name = "landmark", Public = true)]                  // memorials in Phase 1
public partial class Landmark {
    [PrimaryKey, AutoInc] public ulong Id;
    public byte Kind; public int X; public int Y;
    public string Label = "";                               // "Here Grisk fell. Mira, Tob, Ash, and 5 more."
}
[Table(Name = "player_title", Public = true)]
public partial class PlayerTitle {
    [PrimaryKey, AutoInc] public ulong Id;
    [SpacetimeDB.Index.BTree] public Identity Player;
    public string Title = "";                               // "Bane of Grisk"
}
```

**Added in Phase 2:**
- the Held stage and a `HeldBy` column, which go in a new region-held table so the `region` row stays unchanged;
- intent meters in a second state row;
- `Progress` and `Goal` for the Incursion bar, in an incursion table;
- landmark expiry, for graves.

Each is a new table, the safe case on 1.3.

**Cheap pruning.**
- Chronicle ids are AutoInc, so inserting row *n* deletes row *n - 100* by primary key, with no scan.
- `event_contribution` rows are deleted through the `EventId` index when their event resolves.
- The same trick could replace the chat trim's full scan (R12).

**Per-kill and per-hit cost.**
- One `region_tally` update by primary key per kill.
- One `champion` lookup by the unique `MonsterId` index on a player's hit, a monster's attack and a kill. That is one indexed point read each, so there is no scan of events or landmarks per kill.
- One `event_contribution` update only when the monster hit is a champion.

**Per-pass cost.** About six regions, one event, one champion and a few deletes by primary key. That is tiny next to `WorldTick`, which decodes 400 monsters five times a second.

**Hosting cost.**
- Maincloud bills scanned bytes and CPU instructions. The free tier has 2,500 TeV a month, and Pro is $25 for 100,000 TeV ([pricing](https://spacetimedb.com/pricing)).
- The director should not move that needle, and it costs nothing while the world sleeps.
- **The big lever is `WorldTick` itself while players are online.** It should touch only the monsters near players instead of decoding all 400 every 200 ms; see the Prerequisite in section 11.

**Client subscriptions.** Every public table above stays small: about 6 regions, 100 chronicle rows, a handful of events, champions and contributions, and memorials growing by one per win. So the client subscribes to them whole. That avoids relying on subscription `WHERE` filters, which this review could not verify for 1.3.

---

## 7. The director pass

`DirectorPass` is a plain method, not a reducer.
- **When it runs:** `WorldTick` calls it when `now - director_state.LastPassMicros >= 60 s`, which works out to about once every 300 ticks.
- **Why inside the tick:** it inherits the tick's sleep, so an empty world stays idle and unbilled.
- **Why a timestamp:** a tick counter would need resetting on every wake; a timestamp check doesn't.
- **Its budget** never grows with the number of monsters.
- **A director bug must never stop the world.** An exception inside `WorldTick` rolls back the whole tick, including `LastPassMicros`, so a throwing pass would retry every 200 ms and freeze the monsters. So:
  - the pass runs in a `try`/`catch` that logs the error and still advances `LastPassMicros`;
  - each step does its reads first and its writes at the end, so a failed pass leaves little half-written.
- **Turning it off:** a `DirectorEnabled` constant in the module, changed by republishing. No admin reducer is needed.

**Steps:**
1. **Clock.** Advance `OnlineWorldMicros` by the time since the last pass, **capped at 60 s**. The first pass after a wake must not count the hours the world slept.
2. **Fold tallies.** Place each online player in a region and update `LastVisitWorld`. For each region, apply the pressure formula (5.2), zero the tally, and change stages under the dwell rule. On a stage change, write a chronicle entry and a herald line, and set `Region.Cause`.
3. **Advance the event.** Check its online-world timer. On a win or a loss, apply the consequence (8.1), grant titles and the memorial, and write the chronicle entry.
4. **Start a hunt.** If no event is running, `OnlineWorldMicros` is past `NextChampionAt`, and a Wild region holds a player or borders one that does, start a Champion Hunt there (8.1). Place it more than 14 tiles from every player, matching the spawn rule.
5. **Champion lifecycle.** An active champion is a normal `monster` row with a `champion` row pointing at it, so the existing tick moves it, and it counts toward the 400.
   - **New code applies its rank.** Its stats come from `Def(m)` by kind, so rank-scaled HP and damage need a champion lookup in `MonsterAttack` and in the kill path of `PlayerAttack`.
   - **The kill hook** in `PlayerAttack` resolves the event as won before the monster row is deleted.
   - **Expiry** is the pass's job: on expiry it deletes the monster row itself and sets `MonsterId` to 0, because nothing else despawns monsters.

The pass uses no randomness except `ctx.Rng`, as in the rest of the module, and makes no outbound calls. If `DirectorEnabled` is false, the world plays exactly as it does today.

---

## 8. Catalogue of events and region mechanics

**Every event follows the same rules:**
- It **scales live** with the players nearby (HP and goal size) and **can be won solo**.
- It pays by **contribution with no tagging**: bronze, silver or gold, with the rule shown in the UI. To count, a player must deal a minimum share of the damage, not just one hit.
- Its rewards sit **at par** with normal hunting, plus a **title**. Bonus gold and XP are not used, because they invite farming.
- **Dying to a champion or inside an event costs a quarter of your gold, not half,** so players aren't afraid to join.
- It **leaves something behind** whether it is won or lost.
- It is triggered by **world state**, never by a fixed public clock.

**Where the rules come from:**
- FFXIV's FATE tiers and scaling ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE));
- Rift and Warhammer's open participation with no grouping ([Game Developer: The Public Quest](https://gamedeveloper.com/design/the-public-quest));
- GW2's opaque tiers, which taught us to show the rule ([wiki talk](https://wiki.guildwars2.com/wiki/Talk:Dynamic_event));
- the farming of memorised GW2 and WoW cycles ([PC Gamer on Dragon's Stand](https://pcgamer.com/end-of-dragons-gives-guild-wars-2-its-most-challenging-open-world-event-yet), [Dot Esports on the Community Feast timer](https://dotesports.com/?p=1216575), both *(summary)*).

### 8.1 Champion Hunt (Phase 1)
- **Trigger:** see section 7, step 4.
- **What happens:**
  - The herald announces it: "Grisk the Unbowed stirs in the East Wild."
  - The champion is a monster of its base kind, with rank-scaled HP and damage and one trait.
  - Its HP scales with the number of players within 20 tiles when the fight starts, re-checked every 30 s.
  - It leaves after 20 online minutes if no one engages it. That counts as an escape, not a loss.
- **Won:**
  - Region pressure drops by 250.
  - A **memorial landmark** names the top contributors.
  - Each contributor gets a **title** ("Bane of Grisk").
  - A chronicle line records it, and the champion becomes Slain.
- **Lost** (the champion kills a contributor and the event times out with it alive):
  - The champion records the names it beat.
  - It ranks up, from 1 to 2 in Phase 1, and its `NextChampionAt` slot brings it back later with a taunt built from memory: "Mira. You ran last time."
  - A rank-2 champion that wins again stays at rank 2 in Phase 1. From Phase 2, rank 3 or higher **claims** a Wild region, which becomes Held.
- **Shared-world twist:** memory is kept per encounter. The taunt names the top one or two names from the group it last beat *(inferred)*.
- **Why it works:**
  - Nemesis's payoff is a named enemy who remembers you and says so ([PC Gamer](https://www.pcgamer.com/shadow-of-mordors-nemesis-system-inspired-by-multiplayer-sports), [GamesRadar](https://gamesradar.com/shadow-mordor-nemesis-system-amazing-how-works), *(summary)*).
  - Black Desert shows why limited windows and a despawn timer stop one group from camping a boss ([BDO Adventurer's Guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=83), *(summary)*).
  - Tequatl's rework made failure a real option and paid in cosmetics and titles ([release notes](https://www.guildwars2.com/en/news/release-notes-for-tequatl-rising/)).
- **Patent caution:** see R7.

### 8.2 Incursion (Phase 2)
- **Trigger:** a region becomes Held.
- **What happens:**
  - A region-wide bar starts at 100%. **Ordinary kills in that region** push it down, and so do Hunt and Bounty wins there.
  - The bar creeps back up slowly while players are online and away.
  - At 0%, one **climax site** opens: the champion's fortified camp. It needs a few players, scales down for fewer, and stays open for 30 online minutes.
  - Contribution counts across the whole incursion. The pooled reward, a title, pays on the climax kill.
  - No extra monsters spawn at any point.
- **Lost:** if the climax fails, the bar resets to 50%, which is a soft failure.
- **Why it works:** EVE's Sansha incursions have this shape: influence rises on its own and falls as players run sites, and at 0% one mothership site spawns. Loyalty points pool until it dies, which makes the whole community's effort one goal ([EVE University: Incursions](https://wiki.eveuniversity.org/Incursions)).
- **What to avoid:** EVE spent years fixing "sponging", players who pad a fleet to collect payouts for doing nothing, and tuning reward against effort ([EVE University: History of Incursions](https://wiki.eveuniversity.org/History_of_Incursions)). Hence the minimum damage share.

### 8.3 Reclaim and memorial (Phase 2)
- **Trigger:** a won Incursion climax.
- **What happens:**
  - The region drops from Held to Stirring.
  - The camp glyphs become ruins and the banner falls.
  - A **permanent memorial** names everyone who contributed.
  - The herald announces it.
- **Why it works:**
  - The AC Thistledown memorial was the only lasting trace of the community's effort, and it is the part people remember ([loresraat](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)).
  - A change feels earned when players choose the outcome and the world visibly stays changed ([Kotaku on Pochven](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477)).

### 8.4 Bounty board (Phase 2; the low-population event)
- **Trigger:** Stirring and Wild regions, with up to three bounties open at once on the castle board.
- **What happens:**
  - Shared goals that run for days, such as "Thin the wolves in the West Wild (0/60)".
  - Any kill of the right kind in the region counts for everyone, whenever it happens.
  - On completion, contributors are paid and region pressure drops.
- **Why it works:**
  - WoW's world quests are skippable, last days and rotate, which eases fatigue ([Blizzard Watch](https://blizzardwatch.com/2016/04/18/legion-first-look-world-quests/), *(summary)*).
  - Goals that don't need everyone online together suit a small population *(inferred)*.

### 8.5 Caravan (Phase 3)
- **Trigger:** a Calm region next to a Stirring one.
- **What happens:** a merchant caravan glyph walks from the castle to a Calm region and has to survive the crossing.
- **Won:** an **outpost** stands there for a few online days.
- **Lost:** a wreck landmark is left and the outpost doesn't appear.
- **Effort:** it needs NPC pathing, so it is medium effort.
- **Why it works:** escort is one of FFXIV's five FATE types, and an escort fails if the NPC dies ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).

### 8.6 Festival or boon (Phase 2)
- **Trigger:** a region that has been Calm for a long time.
- **What happens:**
  - A lantern festival in the Meadows, or a shrine blessing.
  - Players there get bonus XP and a title, and lights glyphs appear.
  - It lasts about an online hour.
- **Why it works:**
  - This is the reward for **keeping** a place calm, so the director isn't only a source of threats.
  - WoW's Community Feast shows that players turn up for a social, non-combat world event, but its fixed 90-minute cycle got memorised ([Dot Esports](https://dotesports.com/?p=1216575), *(summary)*). Here it is triggered by world state instead.

### 8.7 Night of the Risen (Phase 3)
- **Trigger:** night in server time, in the haunted realm that is in range when it is Wild.
- **What happens:**
  - The spawn mix there swaps to skeletons. **The count stays the same,** so it is a mood change, not a wave.
  - Dawn reverts it.
- **Why it works:** FFXIV gates rare FATEs on weather and on chains of earlier FATEs rather than on schedules ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).

### 8.8 Chain boss (Phase 3)
- **Trigger:** three won events in one region within a few online days.
- **What happens:** a rare rank-5 world boss is unlocked.
- **Why it works:** FFXIV world bosses need chains of 1 to 6 earlier FATEs ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)). This rewards a group that keeps showing up somewhere, without a public timer.

### 8.9 Server arc (Phase 4)
- **What happens:**
  - A multi-week story with two or three valid end states.
  - Example: "The Hollow King". The haunted woods spread or recede depending on how many Incursions are won there over three weeks.
  - Chapters advance from aggregate outcomes.
  - The end state permanently changes the map: a realm's border, a new outpost, or one of the far realms opening up.
- **Why it works:**
  - EVE's Triglavian invasion produced a permanent region. Its lessons are to let players decide the outcome and never lock participants out of the result ([Kotaku](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477), [forum quote of CCP](https://forums.eveonline.com/t/how-ccp-screwed-over-half-the-participants-in-the-triglavian-invasions-chapter-3/274170)).
  - Asheron's Call shows the cost of overriding the players' result ([loresraat](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald)).
- **Authorship:** the owner writes the arc skeleton, its chapters and branches. The director advances it, and the herald voices it.

### 8.10 Ambient mechanics (no event, always on)
- **Graves (Phase 2):**
  - A grave glyph appears on the tile where a player died, with an authored epitaph naming the killer.
  - Graves expire after an online day, with at most 200 at a time.
  - Never in the castle or the Meadows.
  - This is the cheap Dark Souls cue that the world is populated and dangerous ([GamesRadar](https://www.gamesradar.com/au/how-demons-souls-became-one-of-playstations-toughest-yet-most-rewarding-challenges), *(summary)*).
- **Region tint and glyph swaps** for each stage (section 9).
- **Rumours (Phase 2):** the herald speaks templates filled from real `region` and `champion` rows: "They say the wolves are back in the West Wild."

### 8.11 Deliberately not in the deck
- Wave defence (New World's 8-wave fort invasions ([New World](https://www.newworld.com/en-us/news/articles/fight-the-world-invasions))).
- Spawn storms like WoW's Primal Storms ([Ginx](https://ginx.tv/en/world-of-warcraft/dragonflight-primal-storms-rewards-gear-upgrades-toy), *(summary)*).
- Any rise in monster count.
- Anything that intrudes on the castle.

---

## 9. Readability: how players learn what changed and why

The rule is **cause, effect, who, when** on every change *(inferred, from the Sylvester and Koster points in pillar 3)*. Ranked by value for the effort; items 1 to 6 are Phase 1:

1. **Event beacon plus an edge-of-screen pointer** with the distance.
   - The beacon is a tall pulsing glyph column, and the pointer sits at the screen edge.
   - Walking into the radius means "you're in".
   - FFXIV's model is a type icon plus a radius circle, and you join by walking in ([FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE)).
2. **Herald lines** on the System channel, plus a short banner at the top of the screen: "Grisk the Unbowed stirs in the East Wild."
3. **A tint per stage:** warm for Calm, neutral for Stirring, cool for Wild. It can be read from a distance. This is new client work, since `Lighting.ts` uses regions only for motes today.
4. **Glyph swaps, not only colour.** A camp glyph appears for Wild in Phase 1. Banners, ruins and memorial stones follow. This keeps stages readable for colour-blind players.
5. **The chronicle board and the herald in the castle,** newest first, with named contributors. This is the in-world form of Caves of Qud's journal of found histories ([Qud wiki](https://wiki.cavesofqud.com/wiki/Sultan_history)) and of EVE's player-kept history ([Engadget](https://www.engadget.com/2013/03/03/eve-evolved-making-eve-history/)).
6. **Visible contribution tiers with the rule stated,** unlike GW2's opaque gold and silver ([wiki talk](https://wiki.guildwars2.com/wiki/Talk:Dynamic_event)). Titles show beside the player's name.
7. **The why line.** `Region.Cause` is shown on the minimap tooltip and on region entry: "Wild, because no one has hunted here in 3 hours."
8. **Memorials and graves** (8.1, 8.3, 8.10).
9. **Champion taunts from memory,** as a nameplate line plus a chat line.
10. **Rumours** from the herald (8.10).

---

## 10. No LLM (owner decision, November 30, 2026)

The director uses no language model. Every champion name, epithet, taunt, chronicle line and rumour comes from authored lists and templates filled with real names and places. For example, 40 names by 20 epithets gives 800 champions before any repeat.

This removes, in one go:
- the external worker and its admin identity;
- the approval queue;
- the prompt-injection surface;
- the running cost;
- the player reaction to AI text.

The research behind the dropped LLM design is in this file's history (commit `a69ef59`) if the decision is ever revisited.

---

## 11. Phases

Sizes are relative (S, M, L), not time estimates.

### Prerequisite: cut the tick's cost (outside the director, M)
- Make `WorldTick` touch only the monsters near online players. For example, it could look monsters up through an index on a coarse grid cell around each player, instead of decoding all 400 every 200 ms.
- Read the Maincloud dashboard before and after: TeV an hour with one player and with a few players online. Today the full decode costs about 9M wasm instructions per tick.
- This is its own task. It doesn't block Phase 0, but it should land before the director adds load.

### Phase 0: groundwork (S)
- `RegionAt` in C# and TypeScript, with a parity test.
- The `region`, `region_tally` and `director_state` tables, seeded lazily.
- Tally bumps in `PlayerAttack` and `KillPlayer`.
- A `DirectorPass` called from `WorldTick` once a minute, wrapped in `try`/`catch`, that only folds tallies and moves pressure.
- A `/region` debug command showing the stage, pressure and cause.
- The `chronicle` table, and a plain chronicle list in the HUD.
- **Done when:** walking around shows the region name, the pressure numbers move as expected over an evening's play, and the dashboard shows no cost while the world is empty.

### Phase 1: the smallest fun slice (M)
- **Five regions** (the Meadows and the four Wilds) with three stages: Calm, Stirring and Wild.
- A spawn-mix table per stage, a tint per stage, and one camp glyph for Wild.
- **The Champion Hunt (8.1)** at ranks 1 and 2, including:
  - authored name and epithet lists;
  - one trait;
  - memory and taunts;
  - a title and a memorial on a win;
  - a rank-up and a return on a loss.
- One event at a time, on the `NextChampionAt` timer.
- **The herald:** an NPC in the castle with a name (to pick), speaking every announcement, beside the chronicle board.
- A beacon with an edge-of-screen pointer, contribution tiers shown in the UI, and the quarter-gold death cost inside the event.
- **A banned-word check in `ValidateName`** before any name can reach a memorial (R13).
- **Done when:** two players on a quiet evening see, without being told, that the East Wild has turned and a champion is up. They walk there by the pointer, win or lose, and the outcome is visible the next time they pass.
- **Measure:** event turnout, the win rate and how often regions change stage, and tune from those.

### Phase 2: a world with stakes (L)
- The two in-range realms as regions 6 and 7.
- The Held stage, the **Incursion bar** and the **Reclaim and memorial** (8.2, 8.3), with ranks up to 5.
- **The Bounty board** (8.4) and the **Festival** (8.6).
- RimWorld-style intent meters to pick between beat types: each meter rises with online player-minutes and resets when its beat fires ([RimWiki: PopulationIntent](https://rimworldwiki.com/wiki/PopulationIntent)).
- Graves, rumours and the why line on the minimap.

### Phase 3: more of the world (M)
- **The Caravan** (8.5), **Night of the Risen** (8.7) and **the chain boss** (8.8).

### Phase 4: history (L)
- **Server arcs** with branching, permanent end states (8.9), written by the owner.
- Weekly chronicle summaries.

---

## 12. Risks

| # | Risk | What reduces it |
|---|---|---|
| R1 | **Nobody notices.** The UO ecology lesson ([Koster](https://www.raphkoster.com/?p=46439)) | The readability tools are part of Phase 1, not polish. Measure whether players reach events without being told |
| R2 | **Low population.** Events that can't be finished; a world that rots overnight | Live scaling, solo-winnable events, online world-time for every clock, bounties that don't need players online together (8.4) |
| R3 | **Farming and fatigue.** Memorised cycles, reward-per-hour races | Triggers from world state, not clocks; rewards at par plus titles; a per-pass kill cap on pressure |
| R4 | **Exploits.** Letting regions go Wild on purpose; sponging; alt accounts | Calm regions pay too (8.6); contribution needs a minimum share of damage; no tagging, so nothing to steal |
| R5 | **Griefing by the director.** A champion walking into new players | Champions never enter the Meadows or the castle; the Meadows can't go Wild; event deaths cost a quarter of your gold |
| R6 | **Overruling the players.** Breaking trust the way Asheron's Call did on Thistledown | Every outcome branches into a valid world, and the director has no "plot must happen" override |
| R7 | **The Nemesis patent.** US 10,926,179 B2 (Warner Bros, granted February 23, 2021, adjusted expiry August 11, 2036). Its core describes a game event with one NPC persistently changing the parameters of another NPC, in a hierarchy with promotions ([Google Patents](https://patents.google.com/patent/US10926179B2/en)). The claims text was not read | Memory stays **self-only**: a champion's rank changes only from its own fights, and no NPC changes another. There is no hierarchy and no succession. Get a patent attorney to read the claims before building anything where one NPC's fate changes another's. This is not legal advice |
| R9 | **Migration on 1.3.** A schema change that needs a wipe on the live database | New tables only; lazy seeding instead of `Init`; check the publish plan on a scratch database before Maincloud |
| R10 | **Tuning cost.** Most of the work is numbers | The Phase 0 debug view; constants kept in one file; read the chronicle as a log to tune from |
| R11 | **Thin rewards.** Gold, potions and XP are all there is today | Titles are the first reward (owner decision); cosmetics can come later |
| R12 | **Hosting cost.** Maincloud bills CPU. The old tick spent about 80 TeV an hour on an empty world, against a free tier of 2,500 TeV a month. The tick is still the main cost while players are online. Every chat insert past 300 scans the message table, and herald lines add a few a minute | The director runs inside `WorldTick`, so it sleeps when the world does, and it never has a schedule of its own. The tick-cost task comes first. Prune by primary key, not by scans, and fix the chat trim the same way. Each phase checks TeV an hour before it ships |
| R13 | **Names made permanent.** Memorials, titles, taunts and the chronicle broadcast player names, and `ValidateName` has no word filter or rename cooldown. A griefer could rename, join a hunt, and end up on a permanent memorial | A banned-word check in `ValidateName` in Phase 1. Names are snapshotted when written, so a later rename can't change history. An owner-only command, checked against a constant owner identity, deletes a memorial or chronicle line |
| R14 | **A director bug stops the world.** An exception rolls back the whole tick | The pass runs in a `try`/`catch` that still advances its timestamp; the `DirectorEnabled` constant turns it off |

(R8, the LLM risk, was removed along with the LLM.)

---

## 13. Decisions (owner, November 30, 2026)

The owner accepted every recommendation in the plan. Where a question had no single recommendation, the review asked, or set the default below.

| # | Question | Decision |
|---|---|---|
| 1 | Does the world change while nobody is online? | **No.** Every director clock runs on online world-time |
| 2 | How permanent is change? | **Region stages can be reversed; memorials, titles, the chronicle and arc end states are permanent** |
| 3 | Is the director a visible character? | **Yes: a named herald** in the castle who speaks every announcement (asked) |
| 4 | Use an LLM? | **No.** Authored text only (asked) |
| 5 | Death cost in events | **A quarter of your gold** instead of half (asked) |
| 6 | Event rewards | **A title plus a memorial,** with no bonus gold or XP (asked) |
| 7 | The Nemesis patent | **Self-only memory**, and counsel before any design where one NPC changes another (R7) |
| 8 | Regions | **The list in 5.1.** Phase 1 has five regions |
| 9 | The two far realms | **They stay quiet until an arc opens them** (default; overturn freely) |
| 10 | SpacetimeDB 2.x | **Not for the director.** Nothing here needs it |
| 11 | Arcs | **The owner writes the skeletons;** the director advances them and the herald voices them |

**Still the owner's to pick, and none of them blocks the design:**
- the herald's name;
- the region names (the compass names are placeholders);
- the champion name and epithet lists.

---

## Sources by angle

- **Theme-park events:**
  - GW2: [Tequatl notes](https://www.guildwars2.com/en/news/release-notes-for-tequatl-rising/), [map metas](https://wiki.guildwars2.com/wiki/Map_meta_event), [Engadget critique](https://www.engadget.com/2012/08/28/a-critical-look-at-guild-wars-2/).
  - Rift: [Engadget](https://www.engadget.com/2011/07/13/enter-at-your-own-rift-are-rifts-in-danger-of-collapsing/), [PC Gamer interview](https://www.pcgamer.com/rift-executive-producer-scott-hartsman-explains-how-dynamic-content-drives-the-world-of-telara).
  - Warhammer: [Ten Ton Hammer](https://www.tentonhammer.com/articles/war-public-quests-hey-where-is-everybody).
  - WoW: [Blizzard Watch](https://blizzardwatch.com/2016/04/18/legion-first-look-world-quests/), [PC Gamer on BfA](https://www.pcgamer.com/how-is-world-of-warcraft-battle-for-azeroth-holding-up-one-month-after-launch).
  - FFXIV: [FATE wiki](https://ffxiv.consolegameswiki.com/wiki/FATE).
  - New World: [invasions](https://www.newworld.com/en-us/news/articles/fight-the-world-invasions).
  - General: [Game Developer: The Public Quest](https://gamedeveloper.com/design/the-public-quest).
- **Sandbox worlds:**
  - EVE: [Incursions](https://wiki.eveuniversity.org/Incursions), [History of Incursions](https://wiki.eveuniversity.org/History_of_Incursions), [Kotaku on Pochven](https://kotaku.com/eve-onlines-alien-invasion-is-finally-over-1845427477).
  - Asheron's Call: [Live Event](https://loresraat.org/wiki/Live_Event), [Shard of the Herald](https://loresraat.org/wiki/2000/11_-_Shard_of_the_Herald).
  - Ultima Online: [Publish 109](https://uo.com/?p=2094).
  - Star Wars Galaxies: [MassivelyOP on GDC 2021](https://massivelyop.com/2021/07/23/gdc-2021-star-wars-galaxies-was-a-complex-game-of-corporate-greed-and-fan-love/).
  - Black Desert: [world bosses](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=83).
  - Albion: [dev note](https://devtrackers.gg/albion/p/aa1acc37-changes-for-guild-season-13).
- **Simulation and story:** [DF Legends](https://dwarffortresswiki.org/legends), [Koster on UO ecology](https://www.raphkoster.com/?p=46439), [Qud history talk](https://gdcvault.com/play/1025379/Procedurally-Generating-History-in-Caves), [RimWorld storytellers](https://rimworldwiki.com/wiki/AI_Storytellers), [Nemesis patent](https://patents.google.com/patent/US10926179B2/en), [Sylvester, The Simulation Dream](https://gamedeveloper.com/design/the-simulation-dream).
- **Stack:** [schedule tables](https://spacetimedb.com/docs/tables/schedule-tables), [upgrade to 2.0](https://spacetimedb.com/docs/upgrade), [automatic migrations](https://spacetimedb.com/docs/databases/automatic-migrations), [Maincloud](https://spacetimedb.com/docs/how-to/deploy/maincloud), [pricing](https://spacetimedb.com/pricing).

**Not found, so not cited:**
- The GW2 GDC dynamic events talk (unreadable).
- Rift's timer numbers.
- Developer talks on WoW Assaults and Tormentors.
- Dark Tides in UO.
- The Nemesis patent claims text.
- Details of Qud's sultan structure.
- Whether 1.3 subscriptions accept `WHERE` filters (avoided by design).
- Whether adding new tables to the live 1.3 database is a clean automatic migration (to check on a scratch database).
