import { describe, expect, test } from 'bun:test'
import { MoveLog, moveSpeed, slide, walkDirection } from '../src/core/Movement'

const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9)

describe('walkDirection', () => {
    test('forward follows the camera, diagonals are not faster', () => {
        const f = walkDirection(1, 0, 0)!
        close(f.x, 0)
        close(f.y, -1) // yaw 0 looks along -y
        const d = walkDirection(1, 1, 0)!
        close(Math.hypot(d.x, d.y), 1)
        expect(walkDirection(0, 0, 1)).toBeNull()
    })
})

describe('moveSpeed', () => {
    test('walks 10 tiles/s, sprints 3x, and stays under the server cap of 48', () => {
        expect(moveSpeed(false, 60)).toBe(10)
        expect(moveSpeed(true, 60)).toBe(30)
        expect(moveSpeed(true, 700)).toBeLessThanOrEqual(48)
    })
})

describe('slide', () => {
    const monsters = new Set(['5,5'])
    const at = (x: number, y: number) => (monsters.has(`${x},${y}`) ? `m${x},${y}` : undefined)

    test('walks freely in the open', () => {
        const r = slide({ x: 1, y: 1 }, 0.3, 0.2, at, 100, 100)
        close(r.x, 1.3)
        close(r.y, 1.2)
        expect(r.hit).toBeNull()
    })

    test('stops at a monster and reports it', () => {
        const r = slide({ x: 4.1, y: 5 }, 0.3, 0, at, 100, 100)
        close(r.x, 4.1)
        expect(r.hit).toBe('m5,5')
    })

    test('slides along a monster when walking past diagonally', () => {
        const r = slide({ x: 4.1, y: 4.7 }, 0.3, 0.3, at, 100, 100)
        close(r.x, 4.1)
        close(r.y, 5)
        expect(r.hit).toBe('m5,5')
    })

    test('a monster on top of you does not pin you', () => {
        const r = slide({ x: 4.6, y: 5 }, -0.3, 0, at, 100, 100)
        close(r.x, 4.3)
    })

    test('stays inside the map', () => {
        const r = slide({ x: 0.1, y: 98.9 }, -1, 1, at, 100, 100)
        expect(r.x).toBe(0)
        expect(r.y).toBe(99)
    })
})

describe('MoveLog', () => {
    test('accepts moves the server took as sent', () => {
        const log = new MoveLog()
        const a = log.record(1, 1)
        const b = log.record(2, 2)
        expect(log.check(a, 1, 1)).toBe(false)
        expect(log.check(b, 2.1, 2)).toBe(false)
    })

    test('flags a move the server held back', () => {
        const log = new MoveLog()
        log.record(1, 1)
        const b = log.record(9, 1)
        expect(log.check(b, 3, 1)).toBe(true)
    })

    test('ignores moves it never sent, and survives wrap-around', () => {
        const log = new MoveLog()
        log.seq = 0xffffffff
        const s = log.record(1, 1)
        expect(s).toBe(0)
        expect(log.check(12345, 50, 50)).toBe(false)
    })
})
