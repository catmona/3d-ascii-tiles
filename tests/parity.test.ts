import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENEMIES } from '../src/data/entities'
import { FX_STYLES } from '../src/data/effects'
import { TileMap } from '../src/map/TileMap'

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
