import { Vector3 } from '../core/Types'
import { Region } from './Tile'

// A point light. Intensity scales its colour; it fades to nothing at `radius` tiles.
export type Light = {
    position: Vector3
    color: string
    radius: number
    intensity: number
    flicker?: number // 0 steady, 1 a guttering flame
    pulse?: number // slow breathing, radians per second
}

// Motes that also cast light. More can be seen than lit: the far ones only glow.
const MOTE_LIGHTS = 12
const MAX_MOTES = 48
// The lights that move: the player's lantern and the nearest motes. The map's
// fixed lights live in the renderer's light grid instead.
export const DYNAMIC_LIGHTS = 1 + MOTE_LIGHTS

// Motes belong to the world, not to the player: the map is cut into cells and each
// cell hatches a few that loop around a home spot of their own. Walking past them
// leaves them behind. A hash of the cell picks how many and where, so every client
// sees the same ones in the same places.
const CELL = 7
const SLOTS = 3 // most motes a cell can hold
const SEEN = 22 // tiles from the focus a mote can still be seen
const LIT = 12 // tiles from the focus a mote still casts light

// How a mote takes to the player coming near
enum Mood {
    Skittish, // scatters from a moving player, drifts in to one standing still
    Aloof, // keeps its distance, always just out of reach
    Curious, // gathers round a player who stays put
}

// The little lights take after the realm they're in
type MoteStyle = {
    chars: string[]
    colors: string[]
    size: number
    radius: number
    intensity: number
    flutter: number // darting about, in tiles
    blink: boolean
    density: number // motes per cell, on average (up to SLOTS)
    roam: number // how far from home a mote loops, in tiles
    mood: Mood
}

const MOTE_STYLES: Record<Region, MoteStyle> = {
    // Fireflies: plenty of them, keeping to their patch of grass
    [Region.Wild]: {
        chars: ['•'],
        colors: ['#e4ff8a'],
        size: 0.75,
        radius: 4.5,
        intensity: 1.2,
        flutter: 0,
        blink: true,
        density: 1,
        roam: 2.5,
        mood: Mood.Skittish,
    },
    // Will-o'-the-wisps: few and far between, wandering wide, never let you close
    [Region.Haunted]: {
        chars: ['°', '•'],
        colors: ['#9fffe0', '#b0c8ff'],
        size: 0.9,
        radius: 6,
        intensity: 0.9,
        flutter: 0.15,
        blink: false,
        density: 0.45,
        roam: 5,
        mood: Mood.Aloof,
    },
    // Fairies
    [Region.Fairy]: {
        chars: ['✦', '*'],
        colors: ['#ff9ef0', '#8fd8ff', '#ffe28a', '#c9a2ff'],
        size: 0.85,
        radius: 5,
        intensity: 1.4,
        flutter: 0.5,
        blink: false,
        density: 1,
        roam: 3,
        mood: Mood.Curious,
    },
}

export const MOTE_CHARS = Object.values(MOTE_STYLES).flatMap((s) => s.chars)

export type Mote = {
    position: Vector3
    brightness: number
    seed: number
    char: string
    color: string
    size: number
}

// Where the player's presence has pushed or drawn a mote, eased over time
type Nudge = { x: number; y: number; z: number; startle: number; seen: number }

// A mote this frame, before the nearest are kept
type Candidate = {
    key: number
    x: number
    y: number
    z: number
    distance: number
    seed: number
    style: MoteStyle
    startle: number
}

// 0..1 from three integers, the same on every machine
function hash(a: number, b: number, c: number): number {
    let h =
        Math.imul(a, 374761393) ^
        Math.imul(b, 668265263) ^
        Math.imul(c + 1, 1442695041)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
}

function smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)
}

// Animates the lights that move (the player's lantern and the motes it walks among)
// and packs them into flat arrays ready for the shader
export class Lighting {
    public lantern: Light
    public motes: Mote[] = [] // the ones to draw this frame, nearest first
    public positions = new Float32Array(DYNAMIC_LIGHTS * 4) // xyz, radius
    public colors = new Float32Array(DYNAMIC_LIGHTS * 4) // rgb scaled by intensity
    public bounds = new Float32Array(4) // a sphere no light reaches outside of
    public count = 0

    private heightAt: (x: number, y: number) => number
    private regionAt: (x: number, y: number) => Region
    private pool: Mote[]
    private candidates: Candidate[] = []
    private nudges = new Map<number, Nudge>()
    private frame = 0
    private lastTime = -1
    private lastLantern = Vector3.Zero
    private speed = 0 // the lantern's, in tiles per second, eased
    private still = 0 // seconds the lantern has stood still

    public constructor(
        heightAt: (x: number, y: number) => number,
        regionAt: (x: number, y: number) => Region
    ) {
        this.heightAt = heightAt
        this.regionAt = regionAt
        this.lantern = {
            position: Vector3.Zero,
            color: '#ffb870',
            radius: 13,
            intensity: 0.6,
            flicker: 0.15,
        }
        this.pool = Array.from({ length: MAX_MOTES }, () => ({
            position: Vector3.Zero,
            brightness: 0,
            seed: 0,
            char: '•',
            color: '#ffffff',
            size: 1,
        }))
    }

    // `others`: where everyone else is (players, monsters). They stir the motes too.
    public Update(time: number, focus: Vector3, others: Iterable<Vector3> = []) {
        this.count = 0
        this.bounds.set([focus.x, focus.y, focus.z, 0])

        const dt = this.lastTime < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.lastTime))
        this.lastTime = time
        this.trackLantern(dt)

        const { x, y, z } = this.lantern.position
        this.add(this.lantern, x, y, z + 1.5, time)

        this.gather(focus, others, dt)

        // Nearest first: those get the light slots, the rest only glow
        const found = this.candidates
        found.sort((a, b) => a.distance - b.distance)
        this.motes.length = 0
        for (let i = 0; i < found.length && i < MAX_MOTES; i++) {
            const c = found[i]
            const { style, seed: s } = c
            const mote = this.pool[i]
            const wall = Date.now() / 1000
            const shine = style.blink
                ? Math.max(0, Math.sin(wall * 0.9 + s * 3)) ** 2
                : 0.75 + 0.25 * Math.sin(wall * 3 + s)
            // A startled firefly flashes; any mote fades out toward the edge of sight
            const fade = smoothstep(SEEN, SEEN - 5, c.distance)
            // A mote blinked off is gone, not a dark speck on the ground
            if (Math.max(shine, c.startle) * fade < 0.05) continue
            mote.position = new Vector3(c.x, c.y, c.z)
            mote.brightness = Math.max(shine, c.startle) * fade
            mote.seed = s
            mote.char = style.chars[Math.floor(s * 7) % style.chars.length]
            mote.color = style.colors[Math.floor(s * 13) % style.colors.length]
            mote.size = style.size
            this.motes.push(mote)

            if (this.count < DYNAMIC_LIGHTS && c.distance < LIT) {
                this.add(
                    {
                        position: mote.position,
                        color: mote.color,
                        radius: style.radius,
                        intensity:
                            style.intensity *
                            mote.brightness *
                            smoothstep(LIT, LIT - 3, c.distance),
                    },
                    c.x,
                    c.y,
                    c.z,
                    time
                )
            }
        }

        // Forget the nudges of motes left behind
        for (const [key, nudge] of this.nudges) {
            if (nudge.seen !== this.frame) this.nudges.delete(key)
        }

        // Unused slots: no colour, far away
        for (let i = this.count; i < DYNAMIC_LIGHTS; i++) {
            this.positions.set([1e6, 1e6, 1e6, 1], i * 4)
            this.colors.set([0, 0, 0, 0], i * 4)
        }
    }

    private trackLantern(dt: number) {
        const p = this.lantern.position
        if (dt > 0) {
            const moved = Math.hypot(p.x - this.lastLantern.x, p.y - this.lastLantern.y)
            // A jump (respawn, teleport) isn't walking
            const speed = moved > 4 ? 0 : moved / dt
            this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 8))
            this.still = this.speed < 0.4 ? this.still + dt : 0
        }
        this.lastLantern = p
    }

    // Every mote whose cell is within sight of the focus, placed and nudged
    private gather(focus: Vector3, others: Iterable<Vector3>, dt: number) {
        this.frame++
        this.candidates.length = 0
        const wall = Date.now() / 1000
        const lantern = this.lantern.position
        const near: Vector3[] = []
        for (const o of others) {
            // The local player is the lantern, handled on its own
            if (Math.hypot(o.x - lantern.x, o.y - lantern.y) < 0.5) continue
            if (Math.hypot(o.x - focus.x, o.y - focus.y) < SEEN + 4) near.push(o)
        }

        const reach = SEEN + 5
        const cx0 = Math.floor((focus.x - reach) / CELL)
        const cx1 = Math.floor((focus.x + reach) / CELL)
        const cy0 = Math.floor((focus.y - reach) / CELL)
        const cy1 = Math.floor((focus.y + reach) / CELL)
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cy = cy0; cy <= cy1; cy++) {
                for (let k = 0; k < SLOTS; k++) {
                    const hx = (cx + hash(cx, cy, k * 3 + 1)) * CELL
                    const hy = (cy + hash(cx, cy, k * 3 + 2)) * CELL
                    const style = MOTE_STYLES[this.regionAt(hx, hy)]
                    if (hash(cx, cy, k * 3) * SLOTS >= style.density) continue
                    if (Math.hypot(hx - focus.x, hy - focus.y) > reach) continue
                    const key = (cx * 73856093) ^ (cy * 19349663) ^ (k * 83492791)
                    const seed = hash(cx, cy, k + 97) * 1000
                    this.place(key, hx, hy, seed, style, wall, focus, lantern, near, dt)
                }
            }
        }
    }

    private place(
        key: number,
        hx: number,
        hy: number,
        s: number,
        style: MoteStyle,
        wall: number,
        focus: Vector3,
        lantern: Vector3,
        near: Vector3[],
        dt: number
    ) {
        // A slow loop around home, each its own size and pace
        const pace = 0.6 + 0.8 * hash(Math.floor(s), 7, 7)
        let px =
            hx +
            Math.cos(wall * 0.23 * pace + s) * style.roam * (0.5 + 0.5 * Math.sin(s * 3.7)) +
            Math.sin(wall * 9 + s * 5) * style.flutter
        let py =
            hy +
            Math.sin(wall * 0.29 * pace + s * 1.3) * style.roam * (0.5 + 0.5 * Math.cos(s * 2.1)) +
            Math.cos(wall * 11 + s * 3) * style.flutter
        let pz =
            Math.sin(wall * 1.3 + s) * 0.6 + Math.sin(wall * 13 + s) * style.flutter * 0.5

        const nudge = this.nudge(key, px, py, style, lantern, near, dt)
        px += nudge.x
        py += nudge.y
        // Out of sight, it needs no slot
        const distance = Math.hypot(px - focus.x, py - focus.y)
        if (distance >= SEEN) return
        pz += nudge.z + this.heightAt(px, py) + 1.4

        this.candidates.push({
            key,
            x: px,
            y: py,
            z: pz,
            distance,
            seed: s,
            style,
            startle: nudge.startle,
        })
    }

    // How the player (and anyone else about) pushes or draws a mote, eased so it
    // darts away quickly and settles back slowly
    private nudge(
        key: number,
        px: number,
        py: number,
        style: MoteStyle,
        lantern: Vector3,
        near: Vector3[],
        dt: number
    ): Nudge {
        let nudge = this.nudges.get(key)
        if (!nudge) {
            nudge = { x: 0, y: 0, z: 0, startle: 0, seen: 0 }
            this.nudges.set(key, nudge)
        }
        nudge.seen = this.frame

        let tx = 0
        let ty = 0
        let tz = 0
        let startle = 0
        let rate = 0.8 // settling back home

        const dx = px - lantern.x
        const dy = py - lantern.y
        const d = Math.hypot(dx, dy) || 0.001
        const ux = dx / d
        const uy = dy / d
        const moving = this.speed > 0.6
        // Standing still a while draws the friendly ones in, a little more each second
        const welcome = smoothstep(1.5, 5, this.still)

        switch (style.mood) {
            case Mood.Skittish:
                if (moving && d < 4.5) {
                    const push = (4.5 - d) * 0.9
                    tx = ux * push
                    ty = uy * push
                    tz = push * 0.4
                    startle = (4.5 - d) / 4.5
                    rate = 6
                } else if (welcome > 0 && d < 8) {
                    // Drift partway toward the lantern, never onto it
                    const pull = Math.max(0, d - 2.5) * 0.45 * welcome
                    tx = -ux * pull
                    ty = -uy * pull
                    rate = 0.5
                }
                break
            case Mood.Aloof:
                // Back away to keep about six tiles off, unhurried
                if (d < 6) {
                    const back = (6 - d) * 1.1
                    tx = ux * back
                    ty = uy * back
                    rate = 1.2
                }
                break
            case Mood.Curious:
                if (moving && d < 3) {
                    const push = (3 - d) * 0.7
                    tx = ux * push
                    ty = uy * push
                    tz = push * 0.5
                    rate = 4
                } else if (welcome > 0 && d < 10) {
                    // Come and circle the lantern
                    const pull = Math.max(0, d - 1.6) * 0.8 * welcome
                    tx = -ux * pull
                    ty = -uy * pull
                    tz = 0.4 * welcome
                    rate = 1.2
                }
                break
        }

        // Anyone else passing close shoos it aside
        for (const o of near) {
            const ox = px - o.x
            const oy = py - o.y
            const od = Math.hypot(ox, oy)
            if (od > 0.001 && od < 2.5) {
                const push = (2.5 - od) * 0.8
                tx += (ox / od) * push
                ty += (oy / od) * push
                rate = Math.max(rate, 4)
            }
        }

        const ease = 1 - Math.exp(-dt * rate)
        nudge.x += (tx - nudge.x) * ease
        nudge.y += (ty - nudge.y) * ease
        nudge.z += (tz - nudge.z) * ease
        // A startle flashes at once and fades over a second or so
        nudge.startle = Math.max(startle, nudge.startle - dt * 1.2)
        return nudge
    }

    private add(light: Light, x: number, y: number, z: number, time: number) {
        const seed = x * 0.37 + y * 0.71
        const flame =
            0.75 +
            0.25 *
                (Math.sin(time * 13 + seed) * 0.5 +
                    Math.sin(time * 7.3 + seed * 1.7) * 0.3 +
                    Math.sin(time * 23 + seed * 3.1) * 0.2)
        const flicker = light.flicker ?? 0
        let strength = light.intensity * (1 - flicker + flicker * flame)
        if (light.pulse) {
            strength *= 0.7 + 0.3 * Math.sin(time * light.pulse + seed)
        }

        const n = parseInt(light.color.slice(1), 16)
        const i = this.count++ * 4
        this.positions.set([x, y, z, light.radius], i)
        this.colors.set(
            [
                (((n >> 16) & 255) / 255) * strength,
                (((n >> 8) & 255) / 255) * strength,
                ((n & 255) / 255) * strength,
                0,
            ],
            i
        )

        const b = this.bounds
        const reach = Math.hypot(x - b[0], y - b[1], z - b[2]) + light.radius
        b[3] = Math.max(b[3], reach)
    }
}
