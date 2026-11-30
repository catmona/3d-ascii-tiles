/**
 * Free movement: the @ walks anywhere, fast, relative to the camera, and only monsters stand in
 * its way (walking into one attacks it). The client moves itself every frame and tells the
 * server where it got to (`MoveTo`); the server holds everyone to a top speed and echoes each
 * move's sequence number back, so the client can check its prediction against what was accepted.
 */

/** Tiles per second at the default camera distance, and how much faster Shift goes. */
export const WALK_SPEED = 10
export const SPRINT = 3
/** Pulling the camera back speeds the @ up (so it crosses the screen at a similar pace), within these bounds. */
const ZOOM_SPEED_MIN = 0.5
const ZOOM_SPEED_MAX = 1.5
const DEFAULT_ZOOM = 60
/** Two bodies closer than this on both axes overlap. */
export const BODY = 0.8
/** How close a monster must be for a sweep to aim at it, and for a tap-walk to start swinging. */
export const REACH = 1.6
/** How far a sweep reaches (the server allows 2.8, the rest is slack for lag). */
export const SWEEP_REACH = 2.4
/** How often a moving @ reports its position to the server. */
export const SEND_MS = 66
/** A prediction further than this from what the server accepted is replaced by the server's. */
export const SNAP_TOLERANCE = 0.75

export interface Point {
    x: number
    y: number
}

/** Top walking speed in tiles per second (the server allows up to 48). */
export function moveSpeed(sprint: boolean, zoom: number) {
    const boost = Math.min(ZOOM_SPEED_MAX, Math.max(ZOOM_SPEED_MIN, zoom / DEFAULT_ZOOM))
    return WALK_SPEED * (sprint ? SPRINT : 1) * boost
}

/**
 * Camera-relative input (forward, right) → a world direction of length ≤ 1, or null.
 * The camera looks along (-sin yaw, -cos yaw) and its right is (cos yaw, -sin yaw).
 */
export function walkDirection(forward: number, right: number, yaw: number): Point | null {
    const len = Math.hypot(forward, right)
    if (len < 1e-6) return null
    const k = Math.min(1, len) / len // diagonals aren't faster; a half-pushed stick is slower
    const f = forward * k
    const r = right * k
    return { x: -Math.sin(yaw) * f + Math.cos(yaw) * r, y: -Math.cos(yaw) * f - Math.sin(yaw) * r }
}

const overlap = (tx: number, ty: number, x: number, y: number) => Math.max(Math.abs(tx - x), Math.abs(ty - y))

/**
 * Move from `from` by (dx, dy) inside a width × height world, sliding along whatever is in the
 * way. `at(x, y)` gives the blocker standing on that tile. A blocker only stops movement toward
 * it, so a monster that steps onto the @ can't pin it in place. `hit` is what the @ walked into.
 */
export function slide<T>(from: Point, dx: number, dy: number, at: (x: number, y: number) => T | undefined, width: number, height: number) {
    let hit: T | null = null
    const attempt = (mx: number, my: number): Point | null => {
        const x = Math.min(width - 1, Math.max(0, from.x + mx))
        const y = Math.min(height - 1, Math.max(0, from.y + my))
        const cx = Math.round(x)
        const cy = Math.round(y)
        for (let ty = cy - 1; ty <= cy + 1; ty++) {
            for (let tx = cx - 1; tx <= cx + 1; tx++) {
                const b = at(tx, ty)
                if (b === undefined) continue
                const d = overlap(tx, ty, x, y)
                if (d < BODY && d < overlap(tx, ty, from.x, from.y)) {
                    hit ??= b
                    return null
                }
            }
        }
        return { x, y }
    }
    const to = attempt(dx, dy) ?? (dx ? attempt(dx, 0) : null) ?? (dy ? attempt(0, dy) : null) ?? from
    return { x: to.x, y: to.y, hit }
}

/** u32 sequence comparison that survives wrap-around. */
export function seqAfter(a: number, b: number) {
    return ((a - b) | 0) > 0
}

/** Remembers where each move sent to the server put the @, to check against what the server accepted. */
export class MoveLog {
    public seq = 0
    private sent: Array<{ seq: number; x: number; y: number }> = []

    /** A move to (x, y) is being sent: its sequence number. */
    public record(x: number, y: number) {
        this.seq = (this.seq + 1) >>> 0
        this.sent.push({ seq: this.seq, x, y })
        if (this.sent.length > 64) this.sent.shift()
        return this.seq
    }

    /**
     * The server has processed move `seq` and put the @ at (x, y). True when the prediction for
     * that move was off (the server held the @ back), so the client should take the server's word.
     * Moves the log doesn't know (sent before a reset) never count as wrong.
     */
    public check(seq: number, x: number, y: number) {
        while (this.sent.length && seqAfter(seq, this.sent[0].seq)) this.sent.shift()
        const m = this.sent[0]
        if (!m || m.seq !== seq) return false
        this.sent.shift()
        return Math.hypot(m.x - x, m.y - y) > SNAP_TOLERANCE
    }

    public clear() {
        this.sent = []
    }
}
