import { Identity } from '@clockworklabs/spacetimedb-sdk'
import { DbConnection, type Chronicle, type ErrorContext, type EventContext, type Message, type Player as PlayerRow, type PlayerPos, type ReducerEventContext, type Region as RegionRow } from '../module_bindings'
import { STDB_MODULE, STDB_URI, TOKEN_KEY } from '../data/constants'
import { FX_STYLES } from '../data/effects'
import { EntityManager } from '../entities/EntityManager'
import { Enemy } from '../entities/Enemy'
import { Player } from '../entities/Player'
import { effects } from '../map/Effects'
import { renderer } from '../render/Renderer'
import { Signal } from '../utils/Signal'

export type Status = 'connecting' | 'loading' | 'online' | 'offline'

export interface Toast {
    id: number
    text: string
    error: boolean
}

/**
 * Owns the SpacetimeDB connection and mirrors server tables into the engine:
 * world seed → renderer.map, players/monsters → entities, fx → floating text, messages → chat.
 */
class Server {
    public readonly status = new Signal<Status>('connecting')
    public readonly statusDetail = new Signal<string>('')
    /** The local player's row (null until loaded). */
    public readonly me = new Signal<PlayerRow | null>(null)
    public readonly players = new Signal<Map<string, PlayerRow>>(new Map())
    public readonly messages = new Signal<Message[]>([])
    /** The director's regions by id: stage, pressure and the why of the last change. */
    public readonly regions = new Signal<Map<number, RegionRow>>(new Map())
    /** The director's chronicle, oldest first (the server keeps the newest 100). */
    public readonly chronicle = new Signal<Chronicle[]>([])
    public readonly toasts = new Signal<Toast[]>([])
    /** Fires when the local player takes damage / dies (screen effects). */
    public readonly hurt = new Signal<number>(0)
    public readonly died = new Signal<number>(0)

    public conn: DbConnection | null = null
    public myHex = ''
    public readonly entities = new EntityManager()
    public spawn = { x: 0, y: 0, safeRadius: 0 }

    /** server id → engine entity id */
    private readonly playerIds = new Map<string, number>()
    private readonly enemyIds = new Map<bigint, number>()
    /** tile key → enemy, for prediction + inspector */
    public readonly enemyAt = new Map<number, Enemy>()
    /** The server accepted (or set) the local player's exact position — the game checks its prediction. */
    public onMyPos: ((pos: PlayerPos) => void) | null = null
    /** Called when connection state is dropped (before reconnecting) so the game can reset prediction. */
    public onReset: (() => void) | null = null
    /** Highest message id that arrived with the initial subscription (history, not news). */
    public historyMessageId = 0n

    private retryMs = 1000
    private retryTimer = 0
    private toastId = 0
    private started = false
    private clockOffset = 0

    public start() {
        if (this.started) return
        this.started = true
        this.connect()
    }

    public key(x: number, y: number) {
        return y * 4096 + x
    }

    public player(hex: string): Player | undefined {
        const id = this.playerIds.get(hex)
        return id === undefined ? undefined : (this.entities.Get(id) as Player | undefined)
    }

    public get localPlayer(): Player | undefined {
        return this.player(this.myHex)
    }

    public serverNow() {
        return Date.now() + this.clockOffset
    }

    // ───────────────────────────── connection ─────────────────────────────

    private connect() {
        this.status.data = 'connecting'
        let token: string | undefined
        try {
            token = localStorage.getItem(TOKEN_KEY) || undefined
        } catch {
            token = undefined
        }

        DbConnection.builder()
            .withUri(STDB_URI)
            .withModuleName(STDB_MODULE)
            .withToken(token)
            .withCompression('gzip')
            .onConnect((conn, identity, newToken) => this.onConnect(conn, identity, newToken))
            .onDisconnect(() => {
                this.conn = null
                this.statusDetail.data = 'Lost connection to the server.'
                this.status.data = 'offline'
                this.retry()
            })
            .onConnectError((_ctx: ErrorContext, err: Error) => {
                if (token && /401|403|token|unauthor/i.test(String(err))) {
                    try {
                        localStorage.removeItem(TOKEN_KEY)
                    } catch {
                        /* ignore */
                    }
                }
                this.statusDetail.data = `Can't reach the server (${STDB_MODULE}).`
                this.status.data = 'offline'
                this.retry()
            })
            .build()
    }

    private retry() {
        if (this.retryTimer) return
        this.retryTimer = window.setTimeout(() => {
            this.retryTimer = 0
            this.reset()
            this.connect()
        }, this.retryMs)
        this.retryMs = Math.min(this.retryMs * 2, 15000)
    }

    private reset() {
        for (const id of [...this.playerIds.values(), ...this.enemyIds.values()]) this.entities.RemoveEntity(id)
        this.playerIds.clear()
        this.enemyIds.clear()
        this.enemyAt.clear()
        this.players.data = new Map()
        this.messages.data = [] // the new subscription re-sends the whole history
        this.regions.data = new Map()
        this.chronicle.data = []
        this.me.data = null
        this.onReset?.()
    }

    private onConnect(conn: DbConnection, identity: Identity, token: string) {
        this.conn = conn
        this.myHex = identity.toHexString()
        this.retryMs = 1000
        try {
            localStorage.setItem(TOKEN_KEY, token)
        } catch {
            /* private browsing */
        }
        this.status.data = 'loading'
        this.bindTables(conn)
        this.bindReducers(conn)
        conn.subscriptionBuilder()
            .onApplied(() => {
                const msgs = this.messages.data
                this.historyMessageId = msgs.length ? msgs[msgs.length - 1].id : 0n
                this.status.data = 'online'
                this.players.data = new Map(this.players.data)
                this.messages.data = [...this.messages.data]
            })
            .subscribe(['SELECT * FROM world_config', 'SELECT * FROM player', 'SELECT * FROM player_pos', 'SELECT * FROM monster', 'SELECT * FROM fx', 'SELECT * FROM message', 'SELECT * FROM region', 'SELECT * FROM chronicle'])
    }

    // ───────────────────────────── tables → engine ─────────────────────────────

    private bindTables(conn: DbConnection) {
        const db = conn.db
        const map = renderer.map

        // The world is grown once from a fixed seed (baking it into the GPU takes a few
        // seconds), so the server's world_config has to describe that same world.
        const loadConfig = () => {
            const cfg = db.worldConfig.id.find(0)
            if (!cfg) return
            if (map.seed !== cfg.seed || map.mapWidth !== cfg.width || map.mapHeight !== cfg.height) {
                console.warn(`server world ${cfg.width}x${cfg.height} seed ${cfg.seed} differs from the client's ${map.mapWidth}x${map.mapHeight} seed ${map.seed}`)
            }
            this.spawn = { x: cfg.spawnX, y: cfg.spawnY, safeRadius: cfg.safeRadius }
        }
        db.worldConfig.onInsert(loadConfig)
        db.worldConfig.onUpdate(loadConfig)

        db.player.onInsert((_c, row) => this.upsertPlayer(null, row))
        db.player.onUpdate((_c, old, row) => this.upsertPlayer(old, row))
        db.player.onDelete((_c, row) => {
            const hex = row.identity.toHexString()
            const id = this.playerIds.get(hex)
            if (id !== undefined) this.entities.RemoveEntity(id)
            this.playerIds.delete(hex)
            const next = new Map(this.players.data)
            next.delete(hex)
            this.players.data = next
        })

        // Exact positions: the local @ checks its prediction, everyone else glides there.
        const onPos = (pos: PlayerPos) => {
            const hex = pos.identity.toHexString()
            if (hex === this.myHex) this.onMyPos?.(pos)
            else this.player(hex)?.SetTarget(pos.x, pos.y)
        }
        db.playerPos.onInsert((_c, pos) => onPos(pos))
        db.playerPos.onUpdate((_c, _old, pos) => onPos(pos))

        db.monster.onInsert((_c, m) => {
            const e = new Enemy(m.id, m.kind, m.x, m.y)
            e.hp = m.hp
            e.maxHp = m.maxHp
            this.enemyIds.set(m.id, this.entities.AddEntity(e))
            this.enemyAt.set(this.key(m.x, m.y), e)
        })
        db.monster.onUpdate((_c, old, m) => {
            const id = this.enemyIds.get(m.id)
            const e = id === undefined ? undefined : (this.entities.Get(id) as Enemy | undefined)
            if (!e) return
            if (this.enemyAt.get(this.key(old.x, old.y)) === e) this.enemyAt.delete(this.key(old.x, old.y))
            this.enemyAt.set(this.key(m.x, m.y), e)
            if (m.hp < e.hp) e.flash = 1
            e.hp = m.hp
            e.maxHp = m.maxHp
            e.SetTarget(m.x, m.y)
        })
        db.monster.onDelete((_c, m) => {
            const id = this.enemyIds.get(m.id)
            if (id === undefined) return
            const e = this.entities.Get(id) as Enemy | undefined
            if (e && this.enemyAt.get(this.key(m.x, m.y)) === e) this.enemyAt.delete(this.key(m.x, m.y))
            this.entities.RemoveEntity(id)
            this.enemyIds.delete(m.id)
        })

        db.fx.onInsert((ctx: EventContext, fx) => {
            const at = Number(fx.at.microsSinceUnixEpoch / 1000n)
            if (ctx.event.tag !== 'SubscribeApplied') this.clockOffset = this.clockOffset * 0.8 + (at - Date.now()) * 0.2
            else return // don't replay old effects on join
            const style = FX_STYLES[fx.kind]
            if (!style || (style.personal && fx.source !== this.myHex)) return
            effects.spawn(fx.text, style.color, fx.x, fx.y, 1.8, style.scale, style.life)
            if (fx.kind === 0) {
                const e = this.enemyAt.get(this.key(fx.x, fx.y))
                if (e) e.flash = 1
            }
        })

        db.message.onInsert((ctx: EventContext, m) => {
            const list = [...this.messages.data, m]
            if (list.length > 1 && list[list.length - 2].id > m.id) list.sort((a, b) => (a.id < b.id ? -1 : 1))
            this.messages.data = list.slice(-300)
            if (m.channel.tag !== 'System' && ctx.event.tag !== 'SubscribeApplied') {
                const p = this.player(m.sender.toHexString())
                if (p) {
                    p.bubble = m.channel.tag === 'Emote' ? `* ${m.text} *` : m.text
                    p.bubbleUntil = performance.now() + 6000
                }
            }
        })
        db.message.onDelete((_c, m) => {
            this.messages.data = this.messages.data.filter((x) => x.id !== m.id)
        })

        // The director: a handful of region rows (updated once a minute) and a short chronicle.
        const setRegion = (r: RegionRow) => (this.regions.data = new Map(this.regions.data).set(r.id, r))
        db.region.onInsert((_c, r) => setRegion(r))
        db.region.onUpdate((_c, _old, r) => setRegion(r))
        db.chronicle.onInsert((_c, c) => (this.chronicle.data = [...this.chronicle.data, c].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(-100)))
        db.chronicle.onDelete((_c, c) => (this.chronicle.data = this.chronicle.data.filter((x) => x.id !== c.id)))
    }

    private upsertPlayer(old: PlayerRow | null, row: PlayerRow) {
        const hex = row.identity.toHexString()
        const mine = hex === this.myHex
        let p = this.player(hex)
        const pos = this.conn?.db.playerPos.identity.find(row.identity)
        if (!p) {
            p = new Player(hex, pos?.x ?? row.x, pos?.y ?? row.y)
            p.isLocal = mine
            this.playerIds.set(hex, this.entities.AddEntity(p))
        }
        p.name = row.name
        p.color = row.color
        p.level = row.level
        p.online = row.online
        p.visible = row.online
        if (old && row.hp < old.hp) p.flash = 1
        p.hp = row.hp
        p.maxHp = row.maxHp
        if (mine) {
            if (old && row.deaths > old.deaths) this.died.data = this.died.data + 1
            else if (old && row.hp < old.hp) this.hurt.data = this.hurt.data + 1
            this.me.data = row
        } else if (!pos) {
            p.SetTarget(row.x, row.y) // only until their exact position arrives
        }
        const next = new Map(this.players.data)
        next.set(hex, row)
        this.players.data = next
    }

    // ───────────────────────────── feedback ─────────────────────────────

    private bindReducers(conn: DbConnection) {
        const report = (ctx: ReducerEventContext) => {
            const st = ctx.event.status
            if (st.tag === 'Failed' && ctx.event.callerIdentity.toHexString() === this.myHex) this.toast(cleanError(st.value), true)
        }
        conn.reducers.onDrinkPotion(report)
        conn.reducers.onSetName(report)
        conn.reducers.onSetColor(report)
        conn.reducers.onSendMessage(report)
    }

    public toast(text: string, error = false) {
        const t = { id: ++this.toastId, text, error }
        this.toasts.data = [...this.toasts.data.slice(-2), t]
        setTimeout(() => {
            this.toasts.data = this.toasts.data.filter((x) => x.id !== t.id)
        }, 3500)
    }

    public playerName(hex: string) {
        return this.players.data.get(hex)?.name ?? hex.slice(0, 8)
    }

    public inSafeZone(x: number, y: number) {
        return this.spawn.safeRadius > 0 && Math.max(Math.abs(x - this.spawn.x), Math.abs(y - this.spawn.y)) <= this.spawn.safeRadius
    }
}

/** "System.Exception: The name is taken.\n   at Module.SetName(...)" → "The name is taken." */
export function cleanError(raw: string) {
    const first = raw.split('\n')[0]
    return first.replace(/^[\w.]*Exception:\s*/, '').trim() || 'Something went wrong.'
}

export const server = new Server()
