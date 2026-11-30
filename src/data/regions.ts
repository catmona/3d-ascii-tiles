// The world director's regions. Twin of RegionAt in server/Director.cs: keep the two in step
// (tests/parity.test.ts checks the names, the shapes and the realm circles).

export const REGION_NAMES = [
    'the Castle',
    'the Meadows',
    'the North Wild',
    'the East Wild',
    'the South Wild',
    'the West Wild',
    'the Southwest Haunted Wood',
    'the East Fairy Wood',
    'the Northeast Haunted Wood',
    'the Northwest Fairy Wood',
]

export const REGION_SPAWN = { x: 503, y: 545 }
/** Chebyshev radius around spawn that counts as the castle. */
export const CASTLE_RADIUS = 10
/** Straight-line radius around spawn that counts as the Meadows. */
export const MEADOWS_RADIUS = 40

/** TileMap's realms at a 1024 map, as plain circles (the client wobbles the edges; the server can't). */
export const REALM_CIRCLES = [
    { id: 6, x: 362, y: 552, radius: 95 },
    { id: 8, x: 772, y: 302, radius: 110 },
    { id: 7, x: 662, y: 472, radius: 85 },
    { id: 9, x: 272, y: 262, radius: 95 },
]

export const STAGE_NAMES = ['calm', 'stirring', 'wild']
export const STAGE_COLORS = ['#9ad99a', '#e8d27a', '#f07a7a']
export const PRESSURE_MAX = 1000

/** Which region a tile is in. Integer math only, so it agrees with the server exactly. */
export function regionAt(x: number, y: number): number {
    const dx = x - REGION_SPAWN.x
    const dy = y - REGION_SPAWN.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= CASTLE_RADIUS) return 0
    if (dx * dx + dy * dy < MEADOWS_RADIUS * MEADOWS_RADIUS) return 1
    for (const r of REALM_CIRCLES) {
        const rx = x - r.x
        const ry = y - r.y
        if (rx * rx + ry * ry < r.radius * r.radius) return r.id
    }
    if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 2 : 4
    return dx > 0 ? 3 : 5
}
