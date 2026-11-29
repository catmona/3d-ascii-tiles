import { expect, test } from 'bun:test'
import { TileMap } from '../src/map/TileMap'

const fingerprint = (m: TileMap) => m.map.flatMap((row) => row.map((t) => t.char + t.color + t.height)).join('')

test('the same seed gives every player the same map', () => {
    expect(fingerprint(new TileMap(20, 64, 64, 1234))).toBe(fingerprint(new TileMap(20, 64, 64, 1234)))
    expect(fingerprint(new TileMap(20, 64, 64, 1234))).not.toBe(fingerprint(new TileMap(20, 64, 64, 4321)))
})

test('generated tiles use the original palette', () => {
    const m = new TileMap(20, 32, 32, 7)
    for (const row of m.map)
        for (const t of row) {
            expect(m.chars).toContain(t.char)
            expect(m.colors).toContain(t.color)
            expect([0, 1]).toContain(t.height)
        }
})
