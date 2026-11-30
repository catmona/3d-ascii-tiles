import { renderer } from '../render/Renderer'
import { input, InputController } from '../utils/Input'
import { Signal } from '../utils/Signal'
import { FrameTimer, Repeater } from '../utils/Timing'
import { damp } from '../utils/Math'
import { server } from '../net/Server'
import { ACTION_REPEAT_MS, IS_TOUCH, MOVE_REPEAT_MS } from '../data/constants'
import { findPath, reconcile, stepOutcome, type MoveEnv, type PendingMove } from './Movement'
import { updateNameplates } from '../ui/Nameplates'
import type { Player as PlayerRow } from '../module_bindings'

export const FPS = new Signal<number>(0)

/** Unacknowledged moves older than this were lost (dropped connection) — stop waiting for them. */
const PENDING_TIMEOUT_MS = 2000

const FACING: Array<[number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
]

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
    facing: 2,
    predicted: { x: 0, y: 0 },
    drink() {
        server.conn?.reducers.drinkPotion()
    },
}

export function startGame() {
    console.log('Game started')

    const entityManager = server.entities
    const frameTimer = new FrameTimer(60)
    const moveRepeat = new Repeater(MOVE_REPEAT_MS)

    // ── local player prediction ──
    let seq = 0
    let seqReady = false
    let pending: PendingMove[] = []
    let predX = 0
    let predY = 0
    let placed = false
    let path: Array<[number, number]> = []
    let pathTarget: { x: number; y: number } | null = null

    const env: MoveEnv = {
        walkable: (x, y) => renderer.map.inBounds(x, y),
        occupied: (x, y) => server.enemyAt.has(server.key(x, y)),
        canAttackFrom: (x, y) => !server.inSafeZone(x, y),
    }

    // A new connection starts from the server's word: forget the old prediction entirely.
    server.onReset = () => {
        seqReady = false
        pending = []
        path = []
        pathTarget = null
        placed = false
    }

    server.onMyRow = (row: PlayerRow) => {
        if (!seqReady) {
            seq = row.moveSeq
            seqReady = true
        }
        const me = server.localPlayer
        const r = reconcile(env, row.x, row.y, row.moveSeq, pending)
        // Respawn / unstuck / first load: trust the server outright.
        if (!placed || Math.abs(r.x - predX) + Math.abs(r.y - predY) > 3) {
            pending = []
            path = []
            pathTarget = null
            predX = row.x
            predY = row.y
            placed = true
            if (me) {
                me.target = null
                me.SetTarget(row.x, row.y)
            }
            const cam = renderer.Camera.transform.data.position
            cam.x = row.x
            cam.y = row.y
            return
        }
        pending = r.pending
        predX = r.x
        predY = r.y
        me?.SetTarget(predX, predY)
    }

    function step(dx: number, dy: number, now: number) {
        const conn = server.conn
        if (!conn || !placed) return false
        if (pending.length && now - (pending[0].at ?? now) > PENDING_TIMEOUT_MS) pending = []
        if (pending.length > 6) return false
        game.facing = dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3
        const outcome = stepOutcome(env, predX, predY, dx, dy)
        seq = (seq + 1) >>> 0
        pending.push({ seq, dx, dy, at: now })
        conn.reducers.move(dx, dy, seq)
        const me = server.localPlayer
        if (outcome === 'move') {
            predX += dx
            predY += dy
            me?.SetTarget(predX, predY)
            moveRepeat.fire(now)
        } else {
            if (outcome === 'attack') me?.Bump(dx, dy)
            moveRepeat.fire(now, outcome === 'blocked' ? MOVE_REPEAT_MS : ACTION_REPEAT_MS)
        }
        return outcome
    }

    // ── tap / click: walk there, or attack what's there ──
    input.onTap = (cssX, cssY) => {
        const t = renderer.unproject(cssX, cssY)
        if (!t || !placed) return
        inspect(t.x, t.y)
        const p = findPath(env, predX, predY, t.x, t.y)
        if (p && p.length) {
            path = p
            pathTarget = t
        }
    }
    input.onHover = (cssX, cssY) => {
        const t = renderer.unproject(cssX, cssY)
        if (t) inspect(t.x, t.y)
        else game.inspect.data = null
    }

    input.onPress = (k, e) => {
        if (k in InputController.DIRS) {
            // No moveRepeat.reset() here: mashing keys must not out-pace holding one.
            path = []
            pathTarget = null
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
            const hint = server.inSafeZone(predX, predY) ? 'leave the safe zone to fight' : 'walk into it to attack'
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

        // movement: held keys / D-pad first, then any tap-to-walk path
        const dir = input.direction()
        if (dir && moveRepeat.ready(now)) {
            path = []
            pathTarget = null
            const g = renderer.screenDirToGrid(dir[0], dir[1])
            if (g.dx || g.dy) step(g.dx, g.dy, now)
        } else if (!dir && path.length && moveRepeat.ready(now)) {
            const [dx, dy] = path[0]
            const outcome = step(dx, dy, now)
            if (outcome === 'move' || outcome === 'blocked') path.shift()
            if (outcome === 'blocked') path = []
            // keep swinging at a monster at the end of the path until it's gone
            if (outcome === 'attack' && path.length > 1) path = []
            if (!path.length) pathTarget = null
        }

        // camera keys + follow
        const tr = renderer.Camera.transform.data
        if (input.keys.has('q')) tr.rotate(-1.8 * (deltaTime / 1000), 0)
        if (input.keys.has('e')) tr.rotate(1.8 * (deltaTime / 1000), 0)
        if (input.keys.has('pageup')) tr.rotate(0, -1.0 * (deltaTime / 1000))
        if (input.keys.has('pagedown')) tr.rotate(0, 1.0 * (deltaTime / 1000))
        const me = server.localPlayer
        if (me && placed) {
            const p = me.transform.data.position
            const k = damp(10, deltaTime)
            tr.position.x += (p.x - tr.position.x) * k
            tr.position.y += (p.y - tr.position.y) * k
        } else if (renderer.map.seed === null) {
            // drift over the backdrop meadow while connecting
            tr.position.x = 200 + Math.sin(now / 9000) * 40
            tr.position.y = 200 + Math.cos(now / 14000) * 60
            tr.rotation = Math.sin(now / 12000) * 0.4
        }

        game.predicted = { x: predX, y: predY }

        renderer.entities = [...entityManager.All()]
        const [fx, fy] = FACING[game.facing]
        renderer.markers = []
        if (placed) renderer.markers.push({ x: predX + fx, y: predY + fy, color: '#ffd43b' })
        if (pathTarget) renderer.markers.push({ x: pathTarget.x, y: pathTarget.y, color: '#7CFC00' })
    }

    // Handle for debugging in the console and for the end-to-end test.
    ;(window as unknown as { ascii: unknown }).ascii = { server, renderer, game, input }

    server.start()
    requestAnimationFrame(gameLoop)
}
