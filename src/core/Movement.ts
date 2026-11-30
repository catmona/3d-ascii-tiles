/**
 * Movement rules shared by client-side prediction and tap-to-walk. They mirror the server's
 * `Move` reducer: bumping a monster attacks it, except from inside the safe zone.
 */
export interface PendingMove {
    seq: number
    dx: number
    dy: number
    /** performance.now() when it was sent (moves lost to a dropped connection are expired). */
    at?: number
}

export interface MoveEnv {
    walkable(x: number, y: number): boolean
    occupied(x: number, y: number): boolean
    /** Whether a player standing here may attack (the server forbids it inside the safe zone). */
    canAttackFrom?(x: number, y: number): boolean
}

export type StepOutcome = 'move' | 'attack' | 'blocked'

export function stepOutcome(env: MoveEnv, x: number, y: number, dx: number, dy: number): StepOutcome {
    if (env.occupied(x + dx, y + dy)) return env.canAttackFrom?.(x, y) === false ? 'blocked' : 'attack'
    if (env.walkable(x + dx, y + dy)) return 'move'
    return 'blocked'
}

/** u32 sequence comparison that survives wrap-around. */
export function seqAfter(a: number, b: number) {
    return ((a - b) | 0) > 0
}

/** Drop moves the server has processed and replay the rest on top of its position. */
export function reconcile(env: MoveEnv, serverX: number, serverY: number, ackSeq: number, pending: PendingMove[]) {
    const remaining = pending.filter((m) => seqAfter(m.seq, ackSeq))
    let x = serverX
    let y = serverY
    for (const m of remaining) {
        if (stepOutcome(env, x, y, m.dx, m.dy) === 'move') {
            x += m.dx
            y += m.dy
        }
    }
    return { x, y, pending: remaining }
}

/**
 * Breadth-first path of cardinal steps from (sx,sy) to (tx,ty). If the target itself can't be
 * stood on (a monster, a tree) the path ends next to it so the final step bumps it.
 */
export function findPath(env: MoveEnv, sx: number, sy: number, tx: number, ty: number, maxRadius = 40): Array<[number, number]> | null {
    if (sx === tx && sy === ty) return []
    if (Math.abs(tx - sx) > maxRadius || Math.abs(ty - sy) > maxRadius) return null
    const size = maxRadius * 2 + 1
    const prev = new Int32Array(size * size).fill(-1)
    const idx = (x: number, y: number) => (y - sy + maxRadius) * size + (x - sx + maxRadius)
    const queue: number[] = [sx, sy]
    prev[idx(sx, sy)] = idx(sx, sy)
    const dirs = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
    ]
    for (let head = 0; head < queue.length; head += 2) {
        const x = queue[head]
        const y = queue[head + 1]
        for (const [dx, dy] of dirs) {
            const nx = x + dx
            const ny = y + dy
            if (Math.abs(nx - sx) > maxRadius || Math.abs(ny - sy) > maxRadius) continue
            const i = idx(nx, ny)
            if (prev[i] !== -1) continue
            const isTarget = nx === tx && ny === ty
            if (!isTarget && !env.walkable(nx, ny)) continue
            if (!isTarget && env.occupied(nx, ny)) continue
            prev[i] = idx(x, y)
            if (isTarget) {
                const path: Array<[number, number]> = []
                let cur = i
                let cx = nx
                let cy = ny
                while (cur !== idx(sx, sy)) {
                    const p = prev[cur]
                    const px = (p % size) - maxRadius + sx
                    const py = Math.floor(p / size) - maxRadius + sy
                    path.push([cx - px, cy - py])
                    cur = p
                    cx = px
                    cy = py
                }
                return path.reverse()
            }
            queue.push(nx, ny)
        }
    }
    return null
}
