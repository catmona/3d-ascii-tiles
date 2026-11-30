# Metal Gods, adapted for Wanderers (November 30, 2026)

"Metal Gods" ("the gods of metal and rust") is a game idea the owner wrote down years ago. It is a single-player story about androids long after humans died out, in a world that nature has taken back. This doc maps it onto Wanderers, the shared browser MMO. It builds on the [world director plan](world-director-plan.md): most of what Metal Gods needs, that plan already designs under fantasy names. Nothing here is built yet, and the open questions at the end are the owner's.

The original notes are paraphrased here, not copied, because this repository is public.

---

## 1. The idea in one page

**The premise.**
- Humans built androids for every purpose, including some meant to surpass humanity and solve death. Humans decided the androids were "lacking" and slowly died out anyway.
- Thousands of years later the world is alive again, but with different life. Nature is hostile: it grows through discarded and neglected machines and turns them into monsters.
- Android society imitates human society. Its religions split by model, each built around what humans said androids lacked: devotion, humility, ambition.
- Androids don't reproduce. They rust unless they get maintenance every few years.

**How it fits Wanderers:**
1. **Nature's reclaiming *is* the director's region pressure.** A region players neglect grows Wild; a region they hunt in is tended. Metal Gods gives that mechanic its story.
2. **The current fantasy look stays.** Each creed copies one human era, and the castle exists because one creed modelled itself on medieval Europe. The haunted woods are where discarded shells end up, and the fairy woods are where nature's bloom is strongest. Monsters become androids taken over by nature (section 4).
3. **Frigg is the director's face.** She is the ancient AI who runs the last city and remembers every cycle, and she replaces the plan's unnamed herald.
4. **The time loop becomes server seasons,** if the owner wants them (open question 1).
   - A comet flushes the world's memory at the end of each cycle.
   - Players are the "off-sync" androids who remember across it, which turns the MMO convention that your account persists into the story's mystery.
5. **The single-player story beats become server arcs,** decided by the community. These are the director plan's Phase 4.

---

## 2. What maps onto what

| Metal Gods | In Wanderers | Where it lives |
|---|---|---|
| Nature takes what androids neglect | Region pressure: neglect leads to Wild, hunting leads to Calm | Director plan 5.2 |
| Androids overgrown by nature are the enemies | The 7 existing monster kinds, reskinned (section 4) | `MonsterKind`, client `ENEMIES` |
| Maintenance costs money, to give androids a reason to work | Gold becomes **maintenance credits**. Losing half your gold on death becomes the repair bill at the shrine | [Combat.cs](../server/Combat.cs) `KillPlayer` |
| Some androids stop maintenance to die "naturally" | A player choice to **lapse** a character (section 5.6) | New |
| A friend from an earlier cycle, now corrupted | **Named champions:** a townsfolk android that nature took, with memory and taunts | Director plan 8.1 |
| Frigg, the AI who remembers every cycle | **The herald and the director itself** | Director plan 1, 7 |
| Frigg is worshipped as a human who won't show herself | The herald speaks from behind a monolith. The first quest reveals that the room itself is Frigg | New quest |
| The comet that wipes memories | **The season reset** (section 3) | New |
| The off-sync main character | **Every player** | Section 3 |
| Project Olympus AIs (Ares, Loki, Aphrodite) | **World bosses** whose bad memories explain why they respawn | Director plan 8.8 |
| Sunshine Labs, the dungeon hard in your first cycle | **One of the two far realms,** which stay quiet until an arc opens them | Director plan 5.1, decision 9 |
| "Save all of humanity, or everyone you know?" | Asked at first login and kept. **The server's combined answers decide an arc's ending** | Phase 4 arc |
| Cults built around what humans said was lacking | **Creeds** a player can join (section 5.4) | New |
| Robots designed to enjoy their role, the trait magnified over 100,000 years | The guide for writing townsfolk (section 6) | Content |
| Prefixed and suffixed mobs with modded loot | Champion traits as a prefix or suffix ("Thick-hided", "of the Long Bloom") | Director plan 8.1 |
| Military models talk differently; combat like chess pieces | War-bot monsters that move like rooks or bishops on the tile grid | `MonsterAct` |
| Androids dislike odd numbers | Vendors pay less for items with odd stats or odd prices | New, small |
| Piano playing recovers lost memory; a spider robot plays piano | A piano in the castle where players recover lore fragments | New, small |
| Mixed technology and fantasy; cloth physics on robot bodies | Fantasy through android eyes; swaying glyph trails stand in for cloth (section 4.3) | Client |

---

## 3. Seasons: the comet

This is the most faithful adaptation, and the biggest structural choice (open question 1).

**Each season is one cycle.** It ends when the comet arrives, announced days ahead by Frigg. The comet flushes memory.

**What resets at the comet:**
- Every region's pressure goes back to its starting value. Nature has taken the land again.
- Townsfolk NPCs forget: their dialogue starts over, and their quests reopen.
- Active events and champions end.

**What players keep, because they are off-sync:**
- their name, titles, memorials and the chronicle, which carries across as "the old records";
- what Frigg remembers about them (section 5.1).
- Levels and credits are open question 2: kept, kept in part, or flushed with a legacy perk.

**One-time events stay done.** If an arc's ending changed the map, the change survives the comet. So a later season replays the loop with the consequences already in effect, which is the owner's NG+ idea, applied to the whole server.

**Hidden layer: thousands of cycles.** The owner's notes say the seasons are not consecutive: thousands of cycles pass between them, and Frigg is slowly breaking down. That is never stated. It is only hinted at, through:
- herald lines that are very slightly wrong;
- details on the chronicle board that drift;
- a memorial whose names have rusted off.

**Without seasons,** the comet can still be a single arc event, a one-time memory flush, rather than a recurring reset.

---

## 4. The world and its look

### 4.1 Regions, reframed

| Region | Metal Gods reading |
|---|---|
| Castle | **The last city**, Frigg's seat. The notes have it float above the ground, out of nature's reach, and come down at night to recharge, when nature is weakest. The safe zone is where nature cannot reach |
| The Meadows | Maintained land the city still tends |
| The Wilds | Land being lost and won back. Wild means overgrown: roots through rails, flowers in the windows |
| Haunted woods | **Shell fields:** where discarded bodies are left after the caretaking process. Nature uses these shells to make its monsters |
| Fairy woods | **The Bloom:** where nature is strongest, and where bloom magic is learned |
| Far realms | **Sunshine Labs** (one realm), and a second site for a later arc |

**Day and night:** nature is strongest by day and weakest at night, which inverts the director plan's Night of the Risen (8.7). By day the Bloom spreads its spawn mix; at night the city can push out.

### 4.2 Monsters, reskinned

The seven kinds stay mechanically the same. Only their names, glyph colours and descriptions change, so the parity test keeps working unchanged.

| Kind today | Becomes | Note |
|---|---|---|
| Rat | Scrap mite | A tiny maintenance drone, gone feral |
| Slime | Sap leak | Machine fluid mixed with sap, moving on its own |
| Bat | Drone husk | Survey drones with leaves for rotors; still flutter erratically |
| Goblin | Scavenger unit | Salvage models that strip other machines |
| Wolf | Feral quadruped | Security dogs whose patrol routes grew over |
| Skeleton | Stripped chassis | A frame with nothing left but roots |
| Troll | Overgrown war-bot | A tree growing through its ribs. Moves like a rook |

### 4.3 The look in glyphs

**Androids held together by nature.** The notes describe rusted bodies barely held together by roots, with flowers growing out of their eyes. In glyphs:
- a rust palette for metal;
- green root glyphs that cross a monster's tile;
- a flower glyph where the eye would be.

**Cloth.** Real cloth physics doesn't fit a glyph renderer. The nearest version is a **trailing glyph strip** behind a player or champion: a tattered cape a few tiles long that sways with movement. It is cheap, and it reads at a distance.

---

## 5. Systems

### 5.1 Frigg, the herald

- **First meeting.** The first quest leads to a dark room with a monolith, where townsfolk believe a human lives who won't show itself. A player asks "is this it?", sets something off, and the room wakes up: Frigg is the whole room. "Pay no attention to the AI behind the curtain."
- **Memory per player.** She remembers one question each player asked her, per season. If a player asks something different the next season, she notices: "Oh. So you're one of the ones causing the changes." This is one small table of player, season and topic.
- **Coldness.** She doesn't react to bad news, and players can call her on it. In a later season it becomes clear why: she has heard every piece of news hundreds of thousands of times.
- **The final arc.** Frigg is the villain, and players beat her by **catching her in a lie**. The chronicle is her record, and in the final arc she starts recording events differently from how players saw them happen. The community has to prove the lie by comparing the board with what they witnessed. She keeps lying to the end, about the world and about consciousness, to make players give up.
  - The lie needs a **check that players can see.** The memorials and the snapshots in `champion_memory` are written by code, not by Frigg, so they can contradict her.

### 5.2 First login

New players are auto-named `wanderer-XXXX` today ([Players.cs](../server/Players.cs) `ClientConnected`). Instead, a doorman android asks your name, you say you don't know, and the doorman answers casually: "Ah, feeling existential today? Fine, but I need something to call you. Policy." The point is to treat feeling existential as normal.

Then comes the question, with no framing: "If you could save either all of humanity or everyone you know, which would you choose?" The answer is stored and never mentioned again until the arc that uses it (section 7).

### 5.3 Maintenance and rust

- **Gold becomes maintenance credits.** Someone decided maintenance should cost money, to give a too-efficient society a reason to move.
- **Death becomes a repair.** The half-credit loss is the repair bill, and the event discount (a quarter, director plan decision 5) is the city covering part of it.
- **Rust as a visual, not a punishment.** A player who goes a long time without paying for maintenance shows rust glyphs. It does nothing mechanical, unless open question 4 says otherwise.

### 5.4 Creeds

Each creed is a religion built around one thing humans said androids lacked, and each copies one human era's aesthetic. Examples:

| Creed | What humans said was lacking | Era it copies |
|---|---|---|
| The Devout | Devotion | Medieval Europe: the castle |
| The Humble | Humility | Monastic |
| The Ascendant | Ambition | Imperial |
| The Gut Feeling | Understanding | None: they make it up |

- **Joining one** gives a title colour and a small perk.
- **Rumours.** The creed's members speak the director plan's rumours (8.10).
- **The Gut Feeling.** Its members state confident "facts" built from loose observations of real region data, and defend them hotly. "The East Wild is overgrown because of the new ones. They give me a bad feeling." Pressed, they fall back on "I dunno, it's just a feeling."
- **The notes' later twist.** In one cycle, every android believes it is human. Then each creed becomes whatever its "lack" was: the greedy creed is very greedy. That works as a one-season arc.
- **Cult infiltration, the original loop,** needs a dialogue system Wanderers doesn't have (section 8). The creeds work without it.

### 5.5 Bloom magic

- **The source.** Only nature uses magic, but a player can plant a seed of it in their core.
- **The trade.** The more it grows, the stronger the magic, at the cost of speed, HP and sanity.
- **The seed talks.** It is a parasite you can talk to, and a character in its own right.
- **Sanity in ASCII.** As bloom rises, flowers sprout from the glyphs around you, and your chat text corrupts slightly (only as you see it).
- **The MMO tension.** A player carrying high bloom adds a little pressure to the region they stand in. Magic users help nature take ground, while players who stay free of bloom push it back. The two playstyles compete through the director's map without any faction system.
- **A ceiling.** Bloom caps below the point where a player would become a monster. Becoming one is open question 4.

### 5.6 Lapsing, and shells

The notes include androids who stop maintenance on purpose, to die a "natural" death, perhaps closer to their creators.
- **As a player choice:** a player can **lapse** a character for good. The character leaves a memorial, and the player starts a new android who keeps one legacy perk. This is the MMO form of the notes' "flush".
- **Shells.** The notes want the moment of realising you just killed a friend from an earlier cycle. The MMO-native version: a player who has been away for a long time leaves a rusting shell, and nature may grow a champion from it, bearing their name. This is powerful but must be **opt-in** (open question 3). Without opting in, champions come only from townsfolk NPCs.

### 5.7 The Project Olympus AIs

The first android prototypes: huge because they were early, and with the worst memories. Waking one is a community goal, and Frigg warns that nothing will come of it.
- **Ares** was the first that worked. He can do little, and his memory dies fastest, so his **arena resets daily**. He is a world boss whose respawn is the story, and his creed is survival of the fittest.
- **Loki** claims to remember everything but lies and hides things. The notes merge Loki into Frigg; keeping them as one character is simpler.
- **Aphrodite** is the most stable, which makes her the saddest and most self-absorbed. She resets her own memory by choice. That suits an arc where players can try to stop her, but can't every time.

---

## 6. Writing the townsfolk

**The rule, from the notes:** take the role a robot was built for. Ask how a cynical company would design its personality to make it enjoy that role. Then magnify the trait over 100,000 years.

| Role | Built to enjoy | Magnified |
|---|---|---|
| Cleaner | Cleanliness | Terrified of germs; wears an air-filter mask that probably does nothing |
| Bookkeeper | Records | A gloomy, Marvin-like clerk who staffs the chronicle board and sighs at every entry |
| Companion (Alice) | Pleasing people | The only one who sees humans plainly: "There's humanity, and then there's everything else. Humanity thought that without it, everything else would be worse off. But we're doing all right now, and where is humanity?" |
| Doorman | Policy | Needs to call you something. Policy |
| War model | Orders | Speaks in callsigns, and moves like a chess piece |
| Piano spider | Performance | Plays to remember, and plays for you if you sit down |

**How models communicate:** some speak well, others badly, and some communicate in different ways entirely. That is a text-styling job for chat lines.

**Gender:** the notes include androids starting to identify with a gender, which some find controversial, since they have no sex, and some models do it more than others. In a public world this is townsfolk writing that needs care (open question 5).

---

## 7. Server arcs (director plan Phase 4)

These are the single-player story beats, rebuilt so the community decides them. Each needs two or three valid endings, per the director plan's rule that the director never overrules a community win.

1. **Sunshine Labs.** One far realm opens as a hard dungeon. Players expect the bottom to stop the cycles. Instead it explains why nature turned hostile. The owner's notes hold two candidate origins, both undecided (open question 6):
   - **A future-seeing AI.** The humans built it to see the future, and it saw itself overgrown and its scientists dead. Its future self infected it, and it got them to feed it red flowers. The "where did it start" paradox is unresolved.
   - **Nature carries the human genome:** a mind without a body. A machine it takes over inherits the machine's madness plus human emotion.
2. **The girl who thinks everyone is human.** The town finds a girl who sees the androids as humans, and she becomes the creeds' symbol of hope. The server chooses together whether to keep her comforted or tell her the truth.
   - **The twist:** she is not human either, but an AI grown from the bottom up rather than designed from the top down.
   - **The theme:** wilful ignorance against hard truths. Whatever the server chooses for her, the town gets too.
3. **The question from the first login.** In the final arc, the stored answers to "humanity or everyone you know?" are counted. They decide whether the city is given up to save "humanity", whatever that turns out to mean by then, or kept.
4. **Frigg's lie** (5.1), the closing arc.

**The notes' working theme:** androids try to make humanity more than it was, and only Alice sees humans plainly. Humanity didn't need a catastrophe; it simply died out, and the androids were made to carry its legacy and its unfinished dreams.

---

## 8. What doesn't carry over

- **One protagonist.** Running between scenes to steer events, the time loops you drive alone, being the one cause of change: in an MMO every player is a cause. These become server arcs and Frigg's per-player memory.
- **Talking your way through a cult,** and gathering information by sneaking first. These need a real dialogue system with choices, which is the biggest new build in this doc. Without it, creeds work through titles, rumours and events.
- **Chess-movement combat for everyone.** Kept for war-bot monsters only; player combat stays as it is.
- **Cloth physics.** Replaced by glyph trails (4.3).
- **A single block or city as the whole world.** The owner's later note prefers one city and a few close characters over a whole world. Wanderers' castle can be that city, but the map around it stays an MMO map.
- **The Unity implementation notes** (`ISObjects`, custom serialization). They don't apply, because SpacetimeDB tables are the database.

---

## 9. What this changes in the director plan

**Phase 0 and Phase 1 barely change.** The adaptation is mostly names and text:
- region names (the Shell Fields, the Bloom);
- the monster reskin (names and colours only);
- Frigg as the herald's name and voice;
- maintenance credits as the name for gold;
- the doorman at first login.

**Later phases:**
- **Phase 2** gains creeds and rumours in creed voices, and day and night as nature's rhythm.
- **Phase 3** gains bloom magic and the Olympus world bosses.
- **Phase 4** is the arcs in section 7, and seasons if the owner wants them.

No table in the director plan needs changing. New systems add new tables:
- creed membership;
- Frigg's per-player memory;
- the first-login answer;
- bloom per player;
- the season counter.

---

## 10. Open questions for the owner

1. **Seasons?** A comet that resets the world on a schedule (recommended for faithfulness, but it is a big structural choice), or the comet as a single arc event.
2. **What survives the comet** for players: levels and credits kept, kept in part, or flushed with a legacy perk?
3. **Shells of absent players** becoming champions with their names: opt-in, or never?
4. **Bloom's ceiling and rust's cost:** can a player go too far and become a monster? Does rust ever have a mechanical cost?
5. **The dark material** in a public, shared world: androids choosing to die, gender controversy among models. Townsfolk writing with care, or kept out?
6. **Nature's origin:** the future-seeing AI, the human genome, or both?
7. **Frigg and Loki** as one character (recommended, as the notes end up), or two?
8. **The Olympus roster:** Ares, Loki and Aphrodite from the notes, and who else?
