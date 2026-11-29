import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENEMIES } from '../src/data/entities'
import { FX_STYLES } from '../src/data/effects'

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

test('client map size matches the server world', () => {
    const src = server('World.cs')
    expect(Number(src.match(/WorldWidth = (\d+)/)![1])).toBe(400)
    expect(Number(src.match(/WorldHeight = (\d+)/)![1])).toBe(400)
})
