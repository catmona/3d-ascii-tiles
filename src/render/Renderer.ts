import { Camera } from './Camera'
import { Vector3 } from '../core/Types'
import { TileMap } from '../map/TileMap'
import { Signal } from '../utils/Signal'
import reglConstructor from 'regl'
import regl from 'regl'
import { GlyphAtlas } from './ASCII'
import { TILE_SIZE } from '../data/constants'
import { ENEMIES, PLAYER_CHAR } from '../data/entities'
import { hexToRgb, clamp } from '../utils/Math'
import type { Entity } from '../entities/Entity'
import { Player } from '../entities/Player'
import { effects } from '../map/Effects'

const FLOATS_PER_VERT = 8 // x, y, u, v, r, g, b, a
const QUADS_PER_BATCH = 16384 // keeps indices within Uint16 (works on every mobile GPU)

export interface Marker {
    x: number
    y: number
    color: string
}

export class Renderer {
    public Camera: Camera
    public map: TileMap

    private canvas: HTMLCanvasElement
    private regl: reglConstructor.Regl
    private atlas: GlyphAtlas
    private charAtlasTexture: regl.Texture2D
    private atlasVersion = -1

    private drawTiles!: regl.DrawCommand
    private vertexBuffer: regl.Buffer
    private elementBuffer: regl.Elements
    private dpr = 1

    // ── per-frame quad staging (reused, grown on demand) ──
    private capacity = 0
    private qX = new Float32Array(0) // center x (px)
    private qY = new Float32Array(0) // center y (px)
    private qS = new Float32Array(0) // size (px)
    private qSY = new Float32Array(0) // vertical squash (1 = square)
    private qG = new Uint16Array(0) // atlas slot
    private qC = new Float32Array(0) // rgba * 4
    private qKey = new Float64Array(0) // depth sort key
    private order = new Uint32Array(0)
    private vertices = new Float32Array(0)
    private count = 0
    private uvTmp = new Float32Array(4)

    /** Entities the renderer draws (set by the game each frame). */
    public entities: Iterable<Entity> = []
    /** Tile cursors: the tile in front of you, a tap-to-walk destination. */
    public markers: Marker[] = []

    // debug info
    public draws: Signal<number> = new Signal(0)

    public constructor() {
        this.Camera = new Camera(new Vector3(0, 0, 0))
        // Start at a pleasant three-quarter view (pitch 0 would flatten the map to a line).
        this.Camera.transform.data.rotate(0, -0.95)
        this.map = new TileMap(TILE_SIZE, 400, 400)
        this.canvas = document.getElementById('layer-game') as HTMLCanvasElement

        this.regl = reglConstructor({
            canvas: this.canvas,
            attributes: { alpha: false, antialias: false, preserveDrawingBuffer: false },
        })

        // Everything the world can contain, so the atlas rarely needs to grow mid-game.
        const chars = new Set<string>(['?', '█', '▓', '░', '[', ']', PLAYER_CHAR, ...this.map.chars])
        ENEMIES.forEach((e) => chars.add(e.char))
        for (const c of '0123456789+-!xpwodnsgtLEVL%.*:/ ') chars.add(c)
        this.atlas = new GlyphAtlas(chars)
        this.charAtlasTexture = this.regl.texture({ data: this.atlas.canvas, mag: 'linear', min: 'mipmap', mipmap: 'nice', flipY: false })
        this.atlasVersion = this.atlas.version

        this.vertexBuffer = this.regl.buffer({ usage: 'dynamic', type: 'float', length: 4 })
        const idx = new Uint16Array(QUADS_PER_BATCH * 6)
        for (let i = 0; i < QUADS_PER_BATCH; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6)
        this.elementBuffer = this.regl.elements({ data: idx, type: 'uint16' })

        this.registerDrawCommand()
        this.resize()
        window.addEventListener('resize', () => this.resize())
        window.visualViewport?.addEventListener('resize', () => this.resize())
    }

    /** Match the canvas backing store to its CSS size × devicePixelRatio (capped for mobile GPUs). */
    public resize() {
        this.dpr = Math.min(window.devicePixelRatio || 1, 2)
        const w = Math.max(1, Math.round(window.innerWidth * this.dpr))
        const h = Math.max(1, Math.round(window.innerHeight * this.dpr))
        if (this.canvas.width !== w || this.canvas.height !== h) {
            this.canvas.width = w
            this.canvas.height = h
        }
    }

    private registerDrawCommand() {
        type Props = { offset: number; count: number }
        const stride = FLOATS_PER_VERT * 4
        this.drawTiles = this.regl<object, object, Props>({
            vert: `
            precision mediump float;
            attribute vec2 position;
            attribute vec2 uv;
            attribute vec4 color;
            uniform vec2 uResolution;
            varying vec2 vUv;
            varying vec4 vColor;
            void main() {
                vec2 center = 0.5 * uResolution;
                vec2 clip   = (position - center) / center;
                gl_Position = vec4(clip * vec2(1, -1), 0, 1);
                vUv = uv;
                vColor = color;
            }
            `,
            frag: `
            precision mediump float;
            uniform sampler2D atlas;
            varying vec2 vUv;
            varying vec4 vColor;
            void main() {
                vec4 tex = texture2D(atlas, vUv);
                float a = tex.a * vColor.a;
                if (a < 0.01) discard;
                gl_FragColor = vec4(vColor.rgb * tex.rgb, a);
            }
            `,
            attributes: {
                position: (_: unknown, p: Props) => ({ buffer: this.vertexBuffer, offset: p.offset * 4 * stride, stride }),
                uv: (_: unknown, p: Props) => ({ buffer: this.vertexBuffer, offset: p.offset * 4 * stride + 8, stride }),
                color: (_: unknown, p: Props) => ({ buffer: this.vertexBuffer, offset: p.offset * 4 * stride + 16, stride }),
            },
            elements: this.elementBuffer,
            count: (_: unknown, p: Props) => p.count * 6,
            uniforms: {
                uResolution: () => [this.canvas.width, this.canvas.height],
                atlas: () => this.charAtlasTexture,
            },
            blend: {
                enable: true,
                func: { srcRGB: 'src alpha', srcAlpha: 'one', dstRGB: 'one minus src alpha', dstAlpha: 'one minus src alpha' },
            },
            depth: { enable: false },
        } as unknown as regl.DrawConfig) as unknown as regl.DrawCommand
    }

    /** On-screen size of one tile in backing pixels. */
    public get tileSize() {
        return this.map.tileSize * this.Camera.zoom.data * this.dpr
    }

    private toScreen(pos: Vector3) {
        const cosRot = Math.cos(this.Camera.transform.data.rotation)
        const sinRot = Math.sin(this.Camera.transform.data.rotation)

        const worldX = pos.x - this.Camera.transform.data.position.x
        const worldY = pos.y - this.Camera.transform.data.position.y

        const rotatedX = worldX * cosRot - worldY * sinRot
        const rotatedY = worldX * sinRot + worldY * cosRot

        const t = this.tileSize
        const isoX = rotatedX * t
        const isoY = rotatedY * t * Math.sin(this.Camera.transform.data.pitch) - pos.z * (t / 2)

        // Center the world in the canvas
        return [isoX + this.canvas.width / 2, isoY + this.canvas.height / 2, rotatedY]
    }

    /** World → CSS pixels (for HTML name tags). */
    public project(x: number, y: number, z: number) {
        const [sx, sy, depth] = this.toScreen(new Vector3(x, y, z))
        return { x: sx / this.dpr, y: sy / this.dpr, depth, visible: sx > -200 && sy > -200 && sx < this.canvas.width + 200 && sy < this.canvas.height + 200 }
    }

    /** CSS pixels → the tile under them (accounts for terrain height). */
    public unproject(cssX: number, cssY: number): { x: number; y: number } | null {
        const t = this.tileSize
        const tr = this.Camera.transform.data
        const sinP = Math.max(0.05, Math.sin(tr.pitch))
        const cos = Math.cos(tr.rotation)
        const sin = Math.sin(tr.rotation)
        const sx = cssX * this.dpr - this.canvas.width / 2
        const sy = cssY * this.dpr - this.canvas.height / 2
        let z = 0
        let best: { x: number; y: number } | null = null
        for (let i = 0; i < 3; i++) {
            const rx = sx / t
            const ry = (sy + z * (t / 2)) / (t * sinP)
            const wx = rx * cos + ry * sin + tr.position.x
            const wy = -rx * sin + ry * cos + tr.position.y
            best = { x: Math.round(wx), y: Math.round(wy) }
            const tile = this.map.get(best.x, best.y)
            if (!tile || tile.height === z) break
            z = tile.height
        }
        return best && this.map.inBounds(best.x, best.y) ? best : null
    }

    /** Camera-relative direction (from WASD) → the matching cardinal grid step. */
    public screenDirToGrid(forward: number, right: number): { dx: number; dy: number } {
        const r = this.Camera.transform.data.rotation
        // Same basis as Entity.MoveForward / MoveRight.
        const wx = forward * -Math.sin(r) + right * Math.cos(r)
        const wy = forward * -Math.cos(r) + right * -Math.sin(r)
        if (Math.abs(wx) >= Math.abs(wy)) return { dx: Math.sign(wx), dy: 0 }
        return { dx: 0, dy: Math.sign(wy) }
    }

    // ───────────────────────────── staging ─────────────────────────────

    private ensure(n: number) {
        if (n <= this.capacity) return
        const cap = Math.max(1024, Math.ceil(n * 1.5))
        const grow = <T extends Float32Array | Float64Array | Uint16Array | Uint32Array>(old: T, size: number, Ctor: new (n: number) => T) => {
            const a = new Ctor(size)
            a.set(old as never)
            return a
        }
        this.qX = grow(this.qX, cap, Float32Array)
        this.qY = grow(this.qY, cap, Float32Array)
        this.qS = grow(this.qS, cap, Float32Array)
        this.qSY = grow(this.qSY, cap, Float32Array)
        this.qG = grow(this.qG, cap, Uint16Array)
        this.qC = grow(this.qC, cap * 4, Float32Array)
        this.qKey = grow(this.qKey, cap, Float64Array)
        this.order = new Uint32Array(cap)
        this.vertices = new Float32Array(cap * 4 * FLOATS_PER_VERT)
        this.capacity = cap
    }

    private push(sx: number, sy: number, size: number, char: string, r: number, g: number, b: number, a: number, key: number, squash = 1) {
        if (a <= 0.01) return
        const i = this.count++
        this.ensure(this.count)
        this.qX[i] = sx
        this.qY[i] = sy
        this.qS[i] = size
        this.qSY[i] = squash
        this.qG[i] = this.atlas.slot(char)
        this.qC[i * 4] = r
        this.qC[i * 4 + 1] = g
        this.qC[i * 4 + 2] = b
        this.qC[i * 4 + 3] = a
        this.qKey[i] = key
    }

    // ───────────────────────────── frame ─────────────────────────────

    public Draw() {
        if (!this.canvas || !this.regl) return
        this.count = 0
        const now = performance.now()
        const t = this.tileSize
        const map = this.map

        // --- Culling: calculate visible tile bounds (same as before) ---
        const searchRadius =
            Math.ceil(Math.sqrt((this.canvas.width / t) ** 2 + (this.canvas.height / t / Math.max(0.3, Math.sin(this.Camera.transform.data.pitch))) ** 2) / 2) + 2

        const camX = this.Camera.transform.data.position.x
        const camY = this.Camera.transform.data.position.y

        const minX = Math.max(0, Math.floor(camX - searchRadius))
        const maxX = Math.min(map.mapWidth, Math.ceil(camX + searchRadius))
        const minY = Math.max(0, Math.floor(camY - searchRadius))
        const maxY = Math.min(map.mapHeight, Math.ceil(camY + searchRadius))

        // ─── Tiles: one glyph each, lifted by its height (sorted by screenY below) ───
        const tempVec = new Vector3(0, 0, 0)
        for (let y = minY; y < maxY; y++) {
            for (let x = minX; x < maxX; x++) {
                const tile = map.map[y][x]
                tempVec.x = x
                tempVec.y = y
                tempVec.z = tile.height
                const [sx, sy] = this.toScreen(tempVec)
                // ── snap to nearest integer to avoid sub‐pixel jitter:
                const screenX = Math.round(sx)
                const screenY = Math.round(sy)

                // cull if fully off-screen
                if (screenX >= -t && screenY >= -t && screenX <= this.canvas.width + t && screenY <= this.canvas.height + t) {
                    const [r, g, b] = hexToRgb(tile.color)
                    this.push(screenX, screenY, t, tile.char, r, g, b, 1, screenY)
                }
            }
        }

        // ─── Entities: shadow + glyph, sorted in with the tiles ───
        for (const e of this.entities) {
            if (!e.visible) continue
            const p = e.transform.data.position
            if (Math.abs(p.x - camX) > searchRadius || Math.abs(p.y - camY) > searchRadius) continue
            const [ox, oy] = e instanceof Player ? e.bumpOffset : [0, 0]
            tempVec.x = p.x + ox
            tempVec.y = p.y + oy
            tempVec.z = map.heightAt(p.x, p.y)
            const [sx, sy] = this.toScreen(tempVec)
            const size = t * e.scale
            const key = sy + 0.5 // just after the tile it stands on
            this.push(sx, sy + t * 0.12, size * 0.8, '●', 0, 0, 0, 0.35 * e.alpha, key - 0.25, 0.35)
            const [r, g, b] = hexToRgb(e.color)
            const f = e.flash
            const lift = (0.5 + e.lift) * (t / 2) + (size - t) / 2
            this.push(sx, sy - lift, size, e.glyph, r + (1 - r) * f, g + (1 - g) * f, b + (1 - b) * f, e.alpha, key)
        }

        // ── tile cursors ──
        for (const m of this.markers) {
            tempVec.x = m.x
            tempVec.y = m.y
            tempVec.z = map.heightAt(m.x, m.y)
            const [sx, sy] = this.toScreen(tempVec)
            const pulse = 0.55 + 0.35 * Math.sin(now / 180)
            const [r, g, b] = hexToRgb(m.color)
            this.push(sx - t * 0.42, sy, t * 0.9, '[', r, g, b, pulse, sy + 0.4)
            this.push(sx + t * 0.42, sy, t * 0.9, ']', r, g, b, pulse, sy + 0.4)
        }

        // ─── Sort quads *by ascending* screenY so "farther" (higher on screen) get drawn first ───
        const n = this.count
        const order = this.order
        for (let i = 0; i < n; i++) order[i] = i
        const keys = this.qKey
        const sorted = Array.prototype.slice.call(order.subarray(0, n)) as number[]
        sorted.sort((a, b) => keys[a] - keys[b])

        // ── floating text always on top ──
        effects.prune(now)
        for (const fx of effects.items) {
            const age = (now - fx.born) / fx.life
            tempVec.x = fx.x
            tempVec.y = fx.y
            tempVec.z = fx.z + age * 2.2
            const [sx, sy] = this.toScreen(tempVec)
            const size = t * fx.scale * (age < 0.1 ? 0.6 + age * 4 : 1)
            const [r, g, b] = hexToRgb(fx.color)
            const alpha = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3
            const w = size * 0.6
            const startX = sx + fx.drift * t * age - ((fx.text.length - 1) * w) / 2
            for (let i = 0; i < fx.text.length; i++) {
                const ch = fx.text[i]
                if (ch === ' ') continue
                this.push(startX + i * w + 1.5, sy + 1.5, size, ch, 0, 0, 0, alpha * 0.8, 0) // drop shadow
                sorted.push(this.count - 1)
                this.push(startX + i * w, sy, size, ch, r, g, b, alpha, 0)
                sorted.push(this.count - 1)
            }
        }

        this.upload(sorted)
        this.draws.data = sorted.length
    }

    private upload(sorted: number[]) {
        if (this.atlas.version !== this.atlasVersion) {
            this.atlasVersion = this.atlas.version
            this.charAtlasTexture({ data: this.atlas.canvas, mag: 'linear', min: 'mipmap', mipmap: 'nice' })
        }
        const total = sorted.length
        this.ensure(total)
        const v = this.vertices
        const uv = this.uvTmp
        let o = 0
        for (const i of sorted) {
            const half = this.qS[i] / 2
            const halfY = half * this.qSY[i]
            const x0 = this.qX[i] - half
            const x1 = this.qX[i] + half
            const y0 = this.qY[i] - halfY
            const y1 = this.qY[i] + halfY
            this.atlas.uv(this.qG[i], uv)
            const r = clamp(this.qC[i * 4], 0, 1)
            const g = clamp(this.qC[i * 4 + 1], 0, 1)
            const b = clamp(this.qC[i * 4 + 2], 0, 1)
            const a = this.qC[i * 4 + 3]
            // 4 corners: top-left, top-right, bottom-right, bottom-left
            v[o++] = x0; v[o++] = y0; v[o++] = uv[0]; v[o++] = uv[1]; v[o++] = r; v[o++] = g; v[o++] = b; v[o++] = a
            v[o++] = x1; v[o++] = y0; v[o++] = uv[2]; v[o++] = uv[1]; v[o++] = r; v[o++] = g; v[o++] = b; v[o++] = a
            v[o++] = x1; v[o++] = y1; v[o++] = uv[2]; v[o++] = uv[3]; v[o++] = r; v[o++] = g; v[o++] = b; v[o++] = a
            v[o++] = x0; v[o++] = y1; v[o++] = uv[0]; v[o++] = uv[3]; v[o++] = r; v[o++] = g; v[o++] = b; v[o++] = a
        }

        this.regl.poll()
        this.regl.clear({ color: [0, 0, 0, 1] })
        if (!total) return
        this.vertexBuffer({ data: v.subarray(0, o), usage: 'dynamic' })
        for (let start = 0; start < total; start += QUADS_PER_BATCH) {
            this.drawTiles({ offset: start, count: Math.min(QUADS_PER_BATCH, total - start) })
        }
    }
}

export const renderer = new Renderer()
