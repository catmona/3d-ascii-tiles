import { describe, expect, test } from 'bun:test'
import { findPath, reconcile, seqAfter, stepOutcome, type MoveEnv } from '../src/core/Movement'

// 10x10 field with a monster at (3,3).
const env: MoveEnv = {
    walkable: (x, y) => x >= 0 && y >= 0 && x < 10 && y < 10,
    occupied: (x, y) => x === 3 && y === 3,
}

describe('stepOutcome', () => {
    test('moves on open ground', () => expect(stepOutcome(env, 0, 0, 1, 0)).toBe('move'))
    test('blocked at the map edge', () => expect(stepOutcome(env, 0, 0, -1, 0)).toBe('blocked'))
    test('bumping a monster attacks', () => expect(stepOutcome(env, 3, 2, 0, 1)).toBe('attack'))
    test('no attacking from the safe zone', () =>
        expect(stepOutcome({ ...env, canAttackFrom: (x, y) => !(x === 3 && y === 2) }, 3, 2, 0, 1)).toBe('blocked'))
})

describe('reconcile', () => {
    test('replays unacknowledged moves on top of the server position', () => {
        const pending = [
            { seq: 1, dx: 1, dy: 0 },
            { seq: 2, dx: 1, dy: 0 },
            { seq: 3, dx: 0, dy: 1 },
        ]
        const r = reconcile(env, 1, 0, 1, pending)
        expect(r.pending.map((m) => m.seq)).toEqual([2, 3])
        expect([r.x, r.y]).toEqual([2, 1])
    })
    test('server wins once everything is acknowledged', () => {
        expect(reconcile(env, 5, 5, 9, [{ seq: 9, dx: 1, dy: 0 }])).toEqual({ x: 5, y: 5, pending: [] })
    })
    test('sequence numbers survive u32 wrap-around', () => {
        expect(seqAfter(1, 0xffffffff)).toBe(true)
        expect(seqAfter(0xffffffff, 1)).toBe(false)
    })
})

describe('findPath', () => {
    test('walks around a monster to a tile behind it', () => {
        const path = findPath(env, 3, 1, 3, 5)!
        let [x, y] = [3, 1]
        for (const [dx, dy] of path) {
            x += dx
            y += dy
            expect(env.occupied(x, y)).toBe(false)
        }
        expect([x, y]).toEqual([3, 5])
        expect(path.length).toBe(6)
    })
    test('ends with a bump when the target is a monster', () => {
        const path = findPath(env, 3, 0, 3, 3)!
        expect(path).toEqual([
            [0, 1],
            [0, 1],
            [0, 1],
        ])
    })
    test('gives up on far targets', () => expect(findPath(env, 0, 0, 90, 90, 40)).toBeNull())
})
