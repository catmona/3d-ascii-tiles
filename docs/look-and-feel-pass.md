# Look and feel pass (branch `claude/look-and-feel-01d44b`)

Checked in the running game (Vite, no local SpacetimeDB: the console stub below
places an offline @), at noon, dusk and midnight, in the Wild, Haunted and Fairy
realms, walking and sprinting.

## What changed, before and after

| Commit | Before | After |
|---|---|---|
| Day and night ground (`Sky.ts`) | The gap between glyphs (the sky's below-horizon backdrop) was near-black at every hour, and night ambient was brighter than day's: noon and midnight looked alike | Sunlit olive ground by day, deep blue at night with darker sky and cooler ambient; torches and the lantern carry the night |
| Castle stone (`structures.ts`) | Near-white courses blew out to flat white at noon and glared under the wall torches at midnight | Sandy mid-grey stone: readable by day, warmly torchlit at night |
| Creature outlines (`Renderer.ts`, entity loop only) | The @ was grass-sized and grass-bright, lost in the meadow, worst at night | Every creature has a dark outline copy just behind it; players are self-lit, so you and friends read at a glance in any light or fog |
| Haunted canopy (`flora.ts`, `TileMap.ts`) | One solid sheet of identical crimson-black crowns over the @ | Crimson, ashen violet and moss-black crowns, a third of them thinning, more dead bare trees. Only plant looks change: the map's random sequence (and spawn) is untouched |
| Footstep dust (`Game.ts`, `Effects.ts`) | Walking left no trace | A low puff of dust behind the feet (two at a sprint, dimmed at night), a ripple in water. Effects take a `rise` so dust hangs low |
| Minimap colours (`Minimap.tsx`) | Raw ground-glyph colours: a neon lime field unlike the game | Muted ground, darker woods, plum haunted and lilac fairy tints, north-west hill shading |
| Camera lead (`Game.ts`) | Camera trailed the @ by about 1.25 tiles walking and 3.75 sprinting, so the @ slid off-centre | Looks 0.5 to 1 tile ahead while moving (scaled by zoom), settles back over about a second when you stop |

## Next improvements, ranked

1. **Black dots from blinked-off fireflies** (mote code, owned by the mote session): motes with brightness 0 are still drawn with `GLOW` and shade 0, so they show as black specks over the ground by day. Skip motes under about 0.05 brightness. Note left in the shared notes folder.
2. **Region ground wash**: colour the terrain occluder (now depth-only) with a dim, lit copy of the tile colour so Haunted and Fairy ground carry their own tint and slopes shade. Watch the seam at `OCCLUDE_WITHIN` (450 tiles).
3. **Haunted clearings and landmarks**: thin trees in patches with `fbm` noise (not `this.random()`, which would shift the spawn) and put a grave, a ruin or a lit shrine in some.
4. **Pale stone under fixed lights**: the fairy stone ring near (662, 480) still glares white at night under its beacons; a lower light roll-off knee for pale glyphs would fix it everywhere.
5. **Ambient sound**: wind and birds by day, crickets at night, a low drone in Haunted and chimes in Fairy, all quiet WebAudio beds. Needs the owner's taste.
6. **Hit feel**: a short hitstop and a small camera nudge on sweeps that land.
7. **Dev offline mode**: a `?offline` flag that does what the console stub below does, so look checks don't need SpacetimeDB.
8. **Chat panel**: always open on desktop and covers the lower left; fade it when idle.

## Console stub used for checks

```js
const { server, renderer } = window.ascii; server.retry = () => {}; clearTimeout(server.retryTimer)
const s = renderer.map.spawn; server.myHex = 'me'
server.conn = { reducers: { moveTo() {}, attack() {}, drinkPotion() {}, sendMessage() {}, setName() {}, setColor() {} }, db: { playerPos: { identity: { find: () => null } } } }
server.upsertPlayer(null, { identity: { toHexString: () => 'me' }, name: 'wanderer', color: '#ffffff', level: 3, online: true, hp: 30, maxHp: 30, deaths: 0, kills: 4, x: s.x, y: s.y + 6 })
server.onMyPos({ x: s.x, y: s.y + 6, seq: 0, warp: 0 }); server.status.data = 'online'
// time of day: renderer.sky.Set(0.5); teleport: server.onMyPos({ x, y, seq: 0, warp: n })
```
