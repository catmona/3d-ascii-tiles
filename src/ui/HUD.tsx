import { useEffect, useState } from 'react'
import { renderer } from '../render/Renderer'
import { formatClock, partOfDay } from '../render/Sky'
import { FPS, game } from '../core/Game'
import { server } from '../net/Server'
import { useSignal } from './useSignal'
import { PRESSURE_MAX, REGION_NAMES, STAGE_COLORS, STAGE_NAMES, regionAt } from '../data/regions'

function xpForNext(level: number) {
    return 10 + level * level * 6
}

/** ASCII progress bar, e.g. [██████░░░░] */
function Bar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
    const f = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
    return (
        <div className="relative h-4 w-full bg-black/70 ring-1 ring-white/10">
            <div className="h-full transition-[width] duration-200" style={{ width: `${f * 100}%`, background: color }} />
            <div className="absolute inset-0 flex items-center justify-center text-[11px] leading-none text-white [text-shadow:0_1px_2px_#000]">{label}</div>
        </div>
    )
}

/** Where you are: the director's region, its stage and pressure (the server sends them once a minute). */
function RegionLine({ x, y }: { x: number; y: number }) {
    const regions = useSignal(server.regions)
    const id = regionAt(x, y)
    const r = regions.get(id)
    return (
        <div className="mt-1 flex items-baseline justify-between gap-2 text-xs" title={r?.cause || 'Nothing has changed here yet.'}>
            <span className="truncate text-white/70">{REGION_NAMES[id]}</span>
            {r && (
                <span className="shrink-0">
                    <span style={{ color: STAGE_COLORS[r.stage] }}>{STAGE_NAMES[r.stage]}</span>
                    <span className="text-white/30">
                        {' '}
                        {r.pressure}/{PRESSURE_MAX}
                    </span>
                </span>
            )}
        </div>
    )
}

/** The director's chronicle, newest first: a few lines, or more when opened. */
function ChronicleList() {
    const chronicle = useSignal(server.chronicle)
    const [open, setOpen] = useState(false)
    if (chronicle.length === 0) return null
    const lines = chronicle.slice(open ? -12 : -3).reverse()
    return (
        <button className="panel pointer-events-auto block w-[13.5rem] p-2 text-left sm:w-60" onClick={() => setOpen((o) => !o)} aria-label="Chronicle">
            <div className="panel-title mb-1 flex justify-between text-xs">
                <span>┤ chronicle ├</span>
                <span className="text-white/40">{open ? '−' : '+'}</span>
            </div>
            <ul className="space-y-1 text-[11px] leading-4 text-white/70">
                {lines.map((c) => (
                    <li key={c.id.toString()}>{c.text}</li>
                ))}
            </ul>
        </button>
    )
}

/** The original debug readout: FPS, camera position/rotation/pitch, draw calls. Toggle with F3 or by tapping it. */
function Debug() {
    const [fps, setFps] = useState(FPS.data)
    const [drawCalls, setDrawCalls] = useState(renderer.draws.data)
    const [open, setOpen] = useState(false)
    const clock = useSignal(renderer.sky.clock)

    useEffect(() => {
        let last = 0
        const fpsListener = (newFps: number) => {
            const now = performance.now()
            if (now - last < 250) return // re-rendering React at 60Hz is wasteful
            last = now
            setFps(newFps)
            setDrawCalls(renderer.draws.data)
        }
        FPS.addListener(fpsListener)
        const key = (e: KeyboardEvent) => e.key === 'F3' && (e.preventDefault(), setOpen((o) => !o))
        window.addEventListener('keydown', key)
        return () => {
            FPS.removeListener(fpsListener)
            window.removeEventListener('keydown', key)
        }
    }, [])

    const t = renderer.Camera.transform.data
    return (
        <button className="pointer-events-auto block text-left text-[10px] leading-4 text-white/40" onClick={() => setOpen((o) => !o)}>
            <div>{fps.toFixed(0)} fps</div>
            <div>
                {formatClock(clock)} · {partOfDay(clock)}
            </div>
            {open && (
                <>
                    <div>
                        pos {t.position.x.toFixed(1)}, {t.position.y.toFixed(1)}
                    </div>
                    <div>rot {((t.rotation * 180) / Math.PI).toFixed(0)}°</div>
                    <div>pitch {((t.pitch * 180) / Math.PI).toFixed(0)}°</div>
                    <div>draws {drawCalls}</div>
                </>
            )}
        </button>
    )
}

export default function HUD() {
    const me = useSignal(server.me)
    return (
        <div className="space-y-1">
            {me && (
                <div className="panel pointer-events-auto w-[13.5rem] p-2 sm:w-60">
                    <div className="mb-1 flex items-baseline justify-between gap-2">
                        <b className="truncate" style={{ color: me.color }}>
                            @ {me.name}
                        </b>
                        <span className="shrink-0 text-xs text-white/50">lvl {me.level}</span>
                    </div>
                    <div className="space-y-1">
                        <Bar value={me.hp} max={me.maxHp} color={me.hp / me.maxHp > 0.5 ? '#2e8b57' : me.hp / me.maxHp > 0.25 ? '#b8860b' : '#b22222'} label={`${me.hp}/${me.maxHp} hp`} />
                        <Bar value={me.xp} max={xpForNext(me.level)} color="#5b4fbf" label={`${me.xp}/${xpForNext(me.level)} xp`} />
                    </div>
                    <RegionLine x={me.x} y={me.y} />
                    <div className="mt-1.5 grid grid-cols-3 gap-1 text-center text-xs">
                        <span title="gold" className="bg-black/50 py-0.5">
                            <span className="text-yellow-300">$</span>
                            {me.gold}
                        </span>
                        <span title="kills" className="bg-black/50 py-0.5">
                            <span className="text-red-400">x</span>
                            {me.kills}
                        </span>
                        <span title="potions (H to drink)" className="bg-black/50 py-0.5">
                            <span className="text-pink-400">!</span>
                            {me.potions}
                        </span>
                    </div>
                </div>
            )}
            {me && <ChronicleList />}
            <Debug />
        </div>
    )
}

/** Potion button (desktop; touch devices get it in TouchControls). */
export function Hotbar() {
    const me = useSignal(server.me)
    if (!me) return null
    return (
        <div className="panel pointer-events-auto flex gap-1 p-1">
            <button onClick={() => game.drink()} className="relative w-20 bg-black/40 py-1 text-xs ring-1 ring-white/10 hover:bg-white/10" title="Drink a potion (H)">
                <span className="absolute left-1 top-0 text-[10px] text-white/40">H</span>
                <div className="text-lg leading-6 text-pink-400">!</div>
                <div>potion ×{me.potions}</div>
            </button>
        </div>
    )
}

export function InspectCard() {
    const info = useSignal(game.inspect)
    if (!info) return null
    return (
        <div className="panel max-w-60 px-2 py-1 text-xs">
            <b style={{ color: info.color }}>{info.title}</b>
            {info.detail && <div className="text-white/60">{info.detail}</div>}
            <div className="text-white/30">
                {info.x}, {info.y}
            </div>
        </div>
    )
}

export function Toasts() {
    const toasts = useSignal(server.toasts)
    return (
        <div className="pointer-events-none fixed left-1/2 top-[max(0.5rem,env(safe-area-inset-top))] z-50 flex w-[90vw] max-w-md -translate-x-1/2 flex-col items-center gap-1">
            {toasts.map((t) => (
                <div key={t.id} className={`toast px-3 py-1 text-center text-sm ring-1 ${t.error ? 'bg-red-950/90 text-red-100 ring-red-400/40' : 'bg-black/85 text-lime-100 ring-lime-400/40'}`}>
                    {t.text}
                </div>
            ))}
        </div>
    )
}

/** Red flash when hurt; "YOU DIED" when killed. */
export function Vignette() {
    const hurt = useSignal(server.hurt)
    const died = useSignal(server.died)
    const [showDeath, setShowDeath] = useState(false)
    useEffect(() => {
        if (!died) return
        setShowDeath(true)
        const t = setTimeout(() => setShowDeath(false), 2600)
        return () => clearTimeout(t)
    }, [died])
    return (
        <>
            {hurt > 0 && <div key={hurt} className="hurt pointer-events-none fixed inset-0 z-10" />}
            {showDeath && (
                <div className="dead pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center">
                    <pre className="text-4xl font-bold tracking-[0.3em] text-red-400 sm:text-5xl">YOU DIED</pre>
                    <div className="mt-2 text-sm text-white/70">you wake up back at the center…</div>
                </div>
            )}
        </>
    )
}
