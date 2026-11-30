import { renderer } from '../render/Renderer'
import { input, InputController } from '../utils/Input'
import { Signal } from '../utils/Signal'
import { FrameTimer } from '../utils/Timing'
import { Vector3 } from './Types'
import { server } from '../net/Server'
import { ACTION_REPEAT_MS, IS_TOUCH } from '../data/constants'
import { MoveLog, REACH, SEND_MS, SWEEP_REACH, moveSpeed, slide, walkDirection, type Point } from './Movement'
import { effects } from '../map/Effects'
import { updateNameplates } from '../ui/Nameplates'
import type { Enemy } from '../entities/Enemy'
import type { PlayerPos } from '../module_bindings'

export const FPS = new Signal<number>(0)

const held = (...keys: string[]) => keys.some((k) => input.keys.has(k))

export interface Inspect {
    x: number
    y: number
    title: string
    detail: string
    color: string
}

/** UI-facing game state. */
export const game = {
    inspect: new Signal<Inspect | null>(null),
    help: new Signal<boolean>(false),
    map: new Signal<boolean>(false),
    players: new Signal<boolean>(false),
    chatOpen: new Signal<boolean>(!IS_TOUCH),
    predicted: { x: 0, y: 0 },
    drink() {
        server.conn?.reducers.drinkPotion()
    },
}

export function startGame() {
    console.log('Game started')

    const entityManager = server.entities
    const frameTimer = new FrameTimer(60)

    // ── the local @: moves itself every frame, the server checks the speed ──
    let placed = false
    let pos: Point = { x: 0, y: 0 }
    /** The server's warp count: moves sent before a respawn carry an old one and are dropped. */
    let warp = 0
    const log = new MoveLog()
    let lastSent: Point = { x: 0, y: 0 }
    let lastSendAt = 0
    let nextAttackAt = 0
    let walking = false
    /** Where the @ last walked: a sweep with nothing in reach goes this way. */
    let heading: Point = { x: 0, y: 1 }
    /** Tap-to-walk: straight there, or up to a monster and hit it until it's gone. */
    let walkTo: { x: number; y: number; enemy: Enemy | null } | null = null

    const enemyAt = (x: number, y: number) => server.enemyAt.get(server.key(x, y))
    const enemyTile = (e: Enemy) => e.target ?? e.transform.data.position
    const alive = (e: Enemy) => server.entities.Get(e.id) === e
    const inSafeZone = () => server.inSafeZone(Math.round(pos.x), Math.round(pos.y))
    const tile = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) })

    // A new connection starts from the server's word: forget the old prediction entirely.
    server.onReset = () => {
        placed = false
        walkTo = null
        log.clear()
    }

    server.onMyPos = (row: PlayerPos) => {
        const first = !placed
        const warped = row.warp !== warp
        // First load, respawn, or the server held the @ back (lag, or too fast): take its word.
        if (first || warped || log.check(row.seq, row.x, row.y)) {
            pos = { x: row.x, y: row.y }
            lastSent = { ...pos }
            log.clear()
            walkTo = null
            // Cut straight to the player rather than sweeping across the world
            if (first || warped) renderer.Camera.transform.data.position = new Vector3(row.x, row.y, renderer.map.HeightAt(row.x, row.y))
            if (first) log.seq = row.seq
            warp = row.warp
            placed = true
        }
    }

    /**
     * A wide sweep (Space, walking into a monster, or a tapped monster in reach). It's aimed at
     * `at` if given, else at the nearest monster in reach, else the way the @ is walking; the
     * server hits everything in a 220° arc.
     */
    function sweep(now: number, at?: Enemy | null) {
        const conn = server.conn
        if (!conn || now < nextAttackAt || inSafeZone()) return
        const e = at ?? nearestEnemy()
        let dir = heading
        if (e) {
            const t = enemyTile(e)
            const d = Math.hypot(t.x - pos.x, t.y - pos.y)
            if (d > 1e-3) dir = { x: (t.x - pos.x) / d, y: (t.y - pos.y) / d }
        }
        nextAttackAt = now + ACTION_REPEAT_MS
        heading = dir
        conn.reducers.attack(dir.x, dir.y)
        server.localPlayer?.Bump(dir.x, dir.y)
        // The blade's arc: a fan of strokes that fades fast
        const base = Math.atan2(dir.y, dir.x)
        for (let i = -3; i <= 3; i++) {
            const a = base + (i / 3) * 1.75
            const glyph = Math.abs(i) === 3 ? '·' : (Math.abs(Math.sin(a)) > 0.7 ? '-' : '|')
            effects.spawn(glyph, '#e8f4ff', pos.x + Math.cos(a) * SWEEP_REACH * 0.8, pos.y + Math.sin(a) * SWEEP_REACH * 0.8, 1.1, 0.8, 180 + Math.abs(i) * 25)
        }
    }

    function nearestEnemy(): Enemy | null {
        let best: Enemy | null = null
        let bestD = REACH
        const c = tile(pos)
        for (let y = c.y - 2; y <= c.y + 2; y++) {
            for (let x = c.x - 2; x <= c.x + 2; x++) {
                const e = enemyAt(x, y)
                const d = e ? Math.hypot(x - pos.x, y - pos.y) : Infinity
                if (e && d <= bestD) {
                    best = e
                    bestD = d
                }
            }
        }
        return best
    }

    function move(deltaTime: number, now: number) {
        const conn = server.conn
        walking = false
        if (!conn || !placed) return
        const map = renderer.map
        const camera = renderer.Camera

        // Keys (W A S D / arrows, Shift to sprint) or the D-pad steer relative to the camera
        let forward = Number(held('w', 'arrowup')) - Number(held('s', 'arrowdown'))
        let right = Number(held('d', 'arrowright')) - Number(held('a', 'arrowleft'))
        if (!forward && !right && input.virtual) [forward, right] = input.virtual
        let dir = walkDirection(forward, right, camera.transform.data.rotation)
        let step = (moveSpeed(input.keys.has('shift'), camera.zoom) * deltaTime) / 1000

        if (input.keys.has(' ') || input.sweeping) sweep(now) // hold Space (or the button) to keep swinging
        if (dir) walkTo = null
        else if (walkTo) {
            const goal = walkTo.enemy ? enemyTile(walkTo.enemy) : walkTo
            const stopShort = walkTo.enemy ? 1.1 : 0
            const dx = goal.x - pos.x
            const dy = goal.y - pos.y
            const d = Math.hypot(dx, dy)
            if (walkTo.enemy && !alive(walkTo.enemy)) walkTo = null
            else if (d > stopShort + 0.02) {
                dir = { x: dx / d, y: dy / d }
                step = Math.min(step, d - stopShort)
            } else if (!walkTo.enemy) walkTo = null
            if (walkTo?.enemy && d <= REACH) sweep(now, walkTo.enemy)
        }

        if (dir) {
            heading = { x: dir.x, y: dir.y }
            const r = slide(pos, dir.x * step, dir.y * step, enemyAt, map.mapWidth, map.mapHeight)
            walking = Math.abs(r.x - pos.x) + Math.abs(r.y - pos.y) > 1e-4
            pos = { x: r.x, y: r.y }
            if (r.hit) sweep(now, r.hit)
            // Stuck behind something on a tap-walk: give up rather than push forever
            if (!walking && walkTo && !walkTo.enemy) walkTo = null
        }

        // Report where the @ is a few times a second, and at once when it stops
        const moved = Math.abs(pos.x - lastSent.x) + Math.abs(pos.y - lastSent.y) > 0.001
        if (moved && (now - lastSendAt >= SEND_MS || !walking)) {
            conn.reducers.moveTo(pos.x, pos.y, log.record(pos.x, pos.y), warp)
            lastSent = { ...pos }
            lastSendAt = now
        }
    }

    // ── footfalls: a puff of dust behind the @ (a ripple in water), quicker at a sprint ──
    let nextStepAt = 0
    function footfall(now: number) {
        if (!walking || now < nextStepAt) return
        const sprint = input.keys.has('shift')
        nextStepAt = now + (sprint ? 90 : 190)
        const t = tile(pos)
        const wet = renderer.map.map[t.y]?.[t.x]?.liquid
        // Effects shine by their own colour, so dim the dust as the sun goes down
        const light = 0.45 + 0.55 * Math.min(1, Math.max(0, renderer.sky.sun[2] * 4))
        const tone = (v: number) => Math.round(v * light).toString(16).padStart(2, '0')
        const color = wet ? '#9ccfee' : `#${tone(0xb8)}${tone(0xab)}${tone(0x8e)}`
        for (let i = sprint ? 2 : 1; i > 0; i--) {
            const x = pos.x - heading.x * 0.4 + (Math.random() - 0.5) * 0.5
            const y = pos.y - heading.y * 0.4 + (Math.random() - 0.5) * 0.5
            const char = wet ? '~' : Math.random() < 0.6 ? '·' : '.'
            effects.spawn(char, color, x, y, -0.2, wet ? 0.7 : 0.55, wet ? 520 : 380, wet ? 0 : 0.45)
        }
    }

    // ── tap / click: walk there, or attack what's there ──
    input.onTap = (cssX, cssY) => {
        const t = renderer.unproject(cssX, cssY)
        if (!t || !placed) return
        inspect(t.x, t.y)
        walkTo = { x: t.x, y: t.y, enemy: enemyAt(t.x, t.y) ?? null }
    }
    input.onHover = (cssX, cssY) => {
        const t = renderer.unproject(cssX, cssY)
        if (t) inspect(t.x, t.y)
        else game.inspect.data = null
    }

    input.onPress = (k, e) => {
        if (k in InputController.DIRS) {
            walkTo = null
            return
        }
        switch (k) {
            case 'h':
                game.drink()
                break
            case 'tab':
                game.players.data = !game.players.data
                break
            case 'm':
                game.map.data = !game.map.data
                break
            case 'f1':
            case '?':
                game.help.data = !game.help.data
                break
            case 'escape':
                game.help.data = false
                game.map.data = false
                break
            case 'enter':
            case '/':
            case 't':
                e.preventDefault()
                game.chatOpen.data = true
                window.dispatchEvent(new CustomEvent('focus-chat', { detail: k === '/' ? '/' : '' }))
                break
            case '=':
            case '+':
                input.zoom(1.15)
                break
            case '-':
                input.zoom(1 / 1.15)
                break
        }
    }

    function inspect(x: number, y: number) {
        const enemy = server.enemyAt.get(server.key(x, y))
        if (enemy) {
            const hint = inSafeZone() ? 'leave the safe zone to fight' : 'walk into it or press Space to sweep'
            game.inspect.data = { x, y, title: enemy.name, detail: `${enemy.hp}/${enemy.maxHp} hp · ${hint}`, color: enemy.color }
            return
        }
        for (const row of server.players.data.values()) {
            if (row.online && row.x === x && row.y === y) {
                game.inspect.data = { x, y, title: row.name, detail: `level ${row.level} · ${row.kills} kills`, color: row.color }
                return
            }
        }
        game.inspect.data = server.inSafeZone(x, y) ? { x, y, title: 'safe zone', detail: 'monsters keep out · you heal fast here', color: '#ffe680' } : null
    }

    let lastTime = performance.now()
    /** How far ahead of the @ the camera looks, in tiles. */
    const lead = { x: 0, y: 0 }
    const LEAD_RATE = 2.5

    function gameLoop(currentTime: number) {
        // Schedule first: one bad frame must not stop the game for good.
        requestAnimationFrame(gameLoop)
        const deltaTime = Math.min(100, currentTime - lastTime)
        lastTime = currentTime

        // --- Average FPS calculation ---
        FPS.data = frameTimer.push(deltaTime)

        update(deltaTime, currentTime)
        renderer.Draw()
        updateNameplates()
    }

    function update(deltaTime: number, now: number) {
        entityManager.UpdateAll(deltaTime)
        move(deltaTime, now)
        footfall(now)
        const me = server.localPlayer
        if (me && placed) {
            // The local @ is drawn exactly where it is (no gliding), bobbing as it walks
            me.target = null
            me.transform.data.position.x = pos.x
            me.transform.data.position.y = pos.y
            me.lift = walking ? 0.15 * Math.abs(Math.sin(now / 75)) : 0
        }

        // Camera: drag / wheel / Q E R F steer it, and it follows the @ (or idles over
        // the castle while connecting). The @ carries the lantern.
        const map = renderer.map
        const p = me && placed ? me.transform.data.position : map.spawn
        const ground = map.HeightAt(p.x, p.y)
        const camera = renderer.Camera
        camera.Control(input, deltaTime)
        // Lead the @ a little the way it's walking (more at a sprint), so you see
        // where you're going; it eases in and settles back when you stop
        const reach = walking ? (input.keys.has('shift') ? 5 : 2) * Math.min(2, Math.max(0.5, camera.zoom / 60)) : 0
        const settle = 1 - Math.exp((-LEAD_RATE * deltaTime) / 1000)
        lead.x += (heading.x * reach - lead.x) * settle
        lead.y += (heading.y * reach - lead.y) * settle
        camera.Follow(new Vector3(p.x + lead.x, p.y + lead.y, ground), deltaTime, (x, y) => map.HeightAt(x, y))
        renderer.lighting.lantern.position = new Vector3(p.x, p.y, ground + 1)
        renderer.sky.Advance(deltaTime, false)

        game.predicted = { ...pos }

        renderer.entities = [...entityManager.All()]
        renderer.markers = []
        // Yellow: what a sweep would aim at. Green: where a tap is walking to.
        const target = placed && !inSafeZone() ? nearestEnemy() : null
        if (target) renderer.markers.push({ ...tile(enemyTile(target)), color: '#ffd43b' })
        if (walkTo) renderer.markers.push({ ...tile(walkTo.enemy ? enemyTile(walkTo.enemy) : walkTo), color: '#7CFC00' })
        input.EndFrame()
    }

    // Handle for debugging in the console and for the end-to-end test.
    ;(window as unknown as { ascii: unknown }).ascii = { server, renderer, game, input }

    server.start()
    requestAnimationFrame(gameLoop)
}
