import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENEMIES } from '../src/data/entities'
import { FX_STYLES } from '../src/data/effects'
import { TileMap } from '../src/map/TileMap'
import { CASTLE_RADIUS, MEADOWS_RADIUS, REALM_CIRCLES, REGION_NAMES, REGION_SPAWN, regionAt } from '../src/data/regions'

const server = (f: string) => readFileSync(join(import.meta.dir, '../server', f), 'utf8')
const enumNames = (src: string, name: string) =>
    src
        .match(new RegExp(`enum ${name}[^{]*\\{([^}]*)\\}`))![1]
        .split(',')
        .map((s) => s.replace(/\/\/.*$/gm, '').trim())
        .filter(Boolean)

test('client enemy list matches server MonsterKind', () => {
    expect(ENEMIES.map((e) => e.name)).toEqual(enumNames(server('Monsters.cs'), 'MonsterKind').map((n) => n[0] + n.slice(1).toLowerCase()))
})

test('every server FxKind has a client style', () => {
    expect(FX_STYLES.length).toBe(enumNames(server('Tables.cs'), 'FxKind').length)
})

test('client regions match the server director', () => {
    const src = server('Director.cs')
    const constant = (name: string) => Number(src.match(new RegExp(`${name} = (\\d+)`))![1])
    const ids = enumNames(src, 'RegionId')
    // Names, in id order
    const names = [...src.match(/RegionNames =\s*\{([^}]*)\}/)![1].matchAll(/"([^"]*)"/g)].map((m) => m[1])
    expect(names).toEqual(REGION_NAMES)
    expect(ids.length).toBe(REGION_NAMES.length)
    expect(constant('RegionCount')).toBe(REGION_NAMES.length)
    // Shapes
    expect(constant('CastleRadius')).toBe(CASTLE_RADIUS)
    expect(constant('MeadowsRadius')).toBe(MEADOWS_RADIUS)
    const world = server('World.cs')
    expect(Number(world.match(/WorldSpawnX = (\d+)/)![1])).toBe(REGION_SPAWN.x)
    expect(Number(world.match(/WorldSpawnY = (\d+)/)![1])).toBe(REGION_SPAWN.y)
    const circles = [...src.matchAll(/new\(RegionId\.(\w+), (\d+), (\d+), (\d+)\)/g)].map((m) => ({ id: ids.indexOf(m[1]), x: +m[2], y: +m[3], radius: +m[4] }))
    expect(circles).toEqual(REALM_CIRCLES)
    // The circles are the client's own realms
    const realms = (new TileMap(20, 1024, 1024) as unknown as { realms: { x: number; y: number; radius: number }[] }).realms
    expect(realms.map((r) => ({ x: r.x, y: r.y, radius: r.radius }))).toEqual(REALM_CIRCLES.map((c) => ({ x: c.x, y: c.y, radius: c.radius })))
})

test('regionAt places known spots', () => {
    const { x, y } = REGION_SPAWN
    expect(regionAt(x, y)).toBe(0) // castle
    expect(regionAt(x + 10, y - 10)).toBe(0)
    expect(regionAt(x + 11, y)).toBe(1) // meadows
    expect(regionAt(x, y - 39)).toBe(1)
    expect(regionAt(x, y - 40)).toBe(2) // north wild
    expect(regionAt(x + 60, y)).toBe(3) // east wild
    expect(regionAt(x, y + 60)).toBe(4) // south wild
    expect(regionAt(x - 60, y - 60)).toBe(2) // a diagonal goes north/south
    expect(regionAt(x - 60, y - 59)).toBe(5) // west wild
    for (const c of REALM_CIRCLES) expect(regionAt(c.x, c.y)).toBe(c.id)
})

test('the server describes the world the client grows', () => {
    const src = server('World.cs')
    const constant = (name: string) => Number(src.match(new RegExp(`${name} = (\\d+)`))![1])
    // The renderer's map: new TileMap(20, 1024, 1024) with TileMap's default seed
    const map = new TileMap(20, 1024, 1024)
    expect(constant('WorldWidth')).toBe(map.mapWidth)
    expect(constant('WorldHeight')).toBe(map.mapHeight)
    expect(constant('WorldSeed')).toBe(map.seed)
    expect(constant('WorldSpawnX')).toBe(map.spawn.x)
    expect(constant('WorldSpawnY')).toBe(map.spawn.y)
})
