import { expect, test } from 'bun:test'
import { TileMap } from '../src/map/TileMap'

const fingerprint = (m: TileMap) => m.map.flatMap((row) => row.map((t) => t.char + t.color + t.elevation.toFixed(3))).join('')

test('the same seed gives every player the same map', () => {
    expect(fingerprint(new TileMap(20, 64, 64, 1234))).toBe(fingerprint(new TileMap(20, 64, 64, 1234)))
    expect(fingerprint(new TileMap(20, 64, 64, 1234))).not.toBe(fingerprint(new TileMap(20, 64, 64, 4321)))
})

test('bounds and lookups agree', () => {
    const m = new TileMap(20, 128, 96, 7)
    expect(m.inBounds(0, 0)).toBe(true)
    expect(m.inBounds(127, 95)).toBe(true)
    expect(m.inBounds(128, 0)).toBe(false)
    expect(m.inBounds(0, -1)).toBe(false)
    expect(m.get(5, 6)).toBe(m.map[6][5])
    expect(m.get(-1, 0)).toBeUndefined()
    expect(m.seed).toBe(7)
})
