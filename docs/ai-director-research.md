# AI director research (November 30, 2026)

The question: what an L4D2 / Alien: Isolation / Cardinal-style "AI director" could look like in Wanderers (SpacetimeDB 1.3 C# module, browser client, fast crowd combat). Web research from search summaries; anything marked *inferred* is reasoning, not a source.

## How the reference directors work

**Left 4 Dead.** The director cycles **Build Up → Peak → Relax**, driven by a per-player **intensity** value. Intensity rises with damage taken and enemies nearby and decays out of combat. At a peak it stops spawning so the players get a breather. Players doing well get more hordes; players who are struggling get fewer enemies and more health items. ([Booth, GDC 2009](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf), [Game Developer](https://gamedeveloper.com/design/using-intensity-to-drive-player-engagement)) Exact thresholds aren't published, so treat every number as tunable.

**Alien: Isolation.** It has two brains:
- A **director** that always knows where the player is.
- An **alien** that has to find the player with its own senses.

A **menace gauge** rises when the alien is close or seen. At its peak the director pulls the alien away, which keeps dread at a constant medium level. The alien never gets the director's full knowledge, so it stays fair. ([The Perfect Organism](https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation))

**RimWorld storytellers.** These are schedulers, not reactive AI.
- A **threat budget** ("raid points") scales with how strong the colony is.
- Cooldowns space out big events, and a big event is forced if none has happened for a long time.
- Storytellers differ in variance; Randy, for example, scales raids by a random 0.5x to 1.5x.

([RimWiki](https://rimworldwiki.com/wiki/AI_storytellers))

**Shadow of Mordor Nemesis.** It keeps a table of **named enemies**, each with a few traits, a memory of who they fought, and a rule for getting promoted. It needs no generated text. ([PC Gamer](https://www.pcgamer.com/shadow-of-mordors-nemesis-system-inspired-by-multiplayer-sports))

**Which ideas carry over.** Left 4 Dead paces one squad's stress with spawn waves, which is the wrong fit for Wanderers: it is an MMO, not a survival game, so the plan has no hordes. The ideas that do carry over:
- RimWorld's budgets and cooldowns, for spacing out world events.
- Alien's rule that the director knows everything but the creatures stay fair.
- Nemesis's memory.
- Cardinal's idea of one system that keeps a shared world and its story moving.

All of these act on the world everyone shares, not on one group's tension.

## LLM-made content in practice

**What works:**
- Small models with structured (JSON) output.
- Retry-until-valid, with an LLM judge.
- Checking output against a canon database.
- Generating quests in stages, toward goals the system sets.

([arXiv 2601.23206](https://arxiv.org/html/2601.23206))

**What fails:**
- LLMs left to run NPCs break the world's rules.
- Freeform play without goals confuses players.
- The tighter the constraints, the less alive the NPCs feel. ([arXiv 2510.25820](https://arxiv.org/html/2510.25820))

**The biggest risk is moderation.** AI Dungeon's 2021 moderation crisis drove players away. Never put raw player chat into a prompt.

**Cost** is anecdotal: about $2-5 a day for chatty NPC dialogue with 1,000 players on a small model. A director writing a few dozen pieces a day costs pennies.

## What fits this stack

SpacetimeDB **1.3 reducers can't call HTTP**.
- Outbound HTTP came in **1.10** as "procedures" (`ctx.Http`, with tables reached through `ctx.WithTx`). ([docs](https://spacetimedb.com/docs/functions/procedures))
- In C# they are still marked unstable, so using them means upgrading and regenerating the bindings.
- Without upgrading: run a small external worker that subscribes to a summary table, calls an LLM, and writes through an admin-only reducer.

Layers:

1. **Deterministic director in the world tick** (the real director, no running cost). It keeps the shared world changing:
   - **Region state that persists.** A region that players leave alone slowly turns wilder: tougher residents, a camp, a champion. A region players keep clearing calms down. Monster numbers stay about what they are now; the change is in who lives there.
   - **Public world events** on a schedule with cooldowns, announced to everyone and open to anyone who walks there. Examples: a champion roaming a region, a lost caravan, a festival in the castle, a night when skeletons rise.
   - **A slow balancing pass** that eases off a region where players keep dying.
2. **Optional LLM content writer** (worker, or a procedure after an upgrade). It writes only into tables: named champions, titles, event lore, quest blurbs and rumours.
   - Output must be schema-checked JSON.
   - Enum fields must come from whitelists, numbers are clamped to budgets, and text is length-limited and moderated.
   - Anything that fails falls back to a built-in default.
3. **Always server-side and deterministic:** spawning, damage, rewards, budgets and cooldowns. If the LLM is down, the game plays the same with less variety.

## Plan

- **Phase 1:**
  - A region table holding wildness, plus recent kills and deaths.
  - Wildness drifts according to what players do in each region and changes which monsters spawn there.
  - One public world event: a roaming champion with a world announcement.
  - A debug view to tune against.
- **Phase 2:**
  - RimWorld-style event cards: cooldowns, forced events, variance.
  - Nemesis-style named champions who remember who killed them.
  - Server-wide story arcs that move on from what players did as a group.
- **Phase 3:**
  - The LLM content worker, behind validation, moderation and a kill switch.
  - Decide between the worker and procedures (which means an upgrade).

**Risks:**
- Region state has to be readable: players should see why a place changed.
- Most of the cost is tuning.
- Moderation, and prompt injection through player chat.
- LLM spend has to be capped.
