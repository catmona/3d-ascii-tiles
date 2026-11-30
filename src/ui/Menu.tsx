import { useState } from 'react'
import { server } from '../net/Server'
import { game } from '../core/Game'
import { PLAYER_COLORS } from '../data/entities'
import { IS_TOUCH, STDB_MODULE } from '../data/constants'
import { useSignal } from './useSignal'

export const LOGO = `█ █ █ ▄▀█ █▄ █ █▀▄ █▀▀ █▀█ █▀▀ █▀█ █▀
▀▄▀▄▀ █▀█ █ ▀█ █▄▀ ██▄ █▀▄ ██▄ █▀▄ ▄█`

function Logo() {
    return (
        <div className="text-center">
            <pre className="logo inline-block text-left text-[13px] leading-[15px] text-lime-300 sm:text-[17px] sm:leading-[19px]">{LOGO}</pre>
            <div className="mt-1 text-xs text-white/50">a shared world made of letters</div>
        </div>
    )
}

/** Connecting / offline screen, shown over the drifting backdrop meadow. */
export function StatusScreen() {
    const status = useSignal(server.status)
    const detail = useSignal(server.statusDetail)
    if (status === 'online') return null
    const label = status === 'connecting' ? 'connecting' : status === 'loading' ? 'loading the world' : 'server unreachable — retrying'
    return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-black/55 px-4">
            <Logo />
            <div className="text-sm text-white/80">
                <span className="blink text-lime-300">█</span> {label}…
            </div>
            {status === 'offline' && detail && <div className="max-w-sm text-center text-xs text-white/45">{detail}</div>}
            {status === 'offline' && <div className="max-w-sm text-center text-[11px] text-white/30">database: {STDB_MODULE}</div>}
        </div>
    )
}

/** First visit: pick a name + color. */
export function Welcome() {
    const me = useSignal(server.me)
    const status = useSignal(server.status)
    const [done, setDone] = useState(() => {
        try {
            return localStorage.getItem('ascii-tiles:welcomed') === '1'
        } catch {
            return false
        }
    })
    const [name, setName] = useState('')
    const [color, setColor] = useState<string | null>(null)
    if (done || !me || status !== 'online') return null
    const chosen = color ?? me.color

    const enter = (e: React.FormEvent) => {
        e.preventDefault()
        const n = name.trim()
        if (n.length >= 2 && n !== me.name) server.conn?.reducers.setName(n)
        if (chosen !== me.color) server.conn?.reducers.setColor(chosen)
        try {
            localStorage.setItem('ascii-tiles:welcomed', '1')
        } catch {
            /* ignore */
        }
        setDone(true)
        game.help.data = true
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
            <form onSubmit={enter} className="panel pointer-events-auto w-full max-w-sm p-4 sm:p-5">
                <Logo />
                <label htmlFor="name" className="mt-5 block text-xs text-white/60">
                    name
                </label>
                <input
                    id="name"
                    value={name}
                    autoComplete="off"
                    onChange={(e) => setName(e.target.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16))}
                    placeholder={me.name}
                    className="mt-1 w-full bg-black/60 p-2 text-[16px] text-white outline-none ring-1 ring-lime-400/30 focus:ring-lime-300"
                />
                <div className="mt-4 text-xs text-white/60">color</div>
                <div className="mt-1 grid grid-cols-7 gap-1.5">
                    {PLAYER_COLORS.map((c) => (
                        <button
                            type="button"
                            key={c}
                            onClick={() => setColor(c)}
                            aria-label={`color ${c}`}
                            className={`aspect-square bg-black/60 text-lg font-bold ring-2 ${chosen === c ? 'ring-white' : 'ring-transparent'}`}
                            style={{ color: c }}
                        >
                            @
                        </button>
                    ))}
                </div>
                <div className="my-4 text-center text-2xl" style={{ color: chosen }}>
                    @ <span className="text-sm">{name || me.name}</span>
                </div>
                <button type="submit" className="w-full bg-lime-400/15 py-2.5 text-lime-100 ring-1 ring-lime-300/60 hover:bg-lime-400/25">
                    [ enter the world ]
                </button>
            </form>
        </div>
    )
}

const KEYS: Array<[string, string]> = IS_TOUCH
    ? [
          ['D-pad', 'walk (relative to the camera)'],
          ['tap the ground', 'walk there · tap a monster to attack it'],
          ['drag', 'rotate + tilt the camera'],
          ['pinch', 'zoom'],
          ['!', 'drink a potion'],
          ['map', 'tap the minimap for the world map'],
      ]
    : [
          ['W A S D / arrows', 'walk (relative to the camera)'],
          ['Shift', 'sprint'],
          ['click the ground', 'walk there (or attack the monster there)'],
          ['Space (hold), walk into a monster', 'sweep: hits everything in front of you'],
          ['Q / E, right-drag', 'rotate camera (drag up/down tilts)'],
          ['wheel, + / −', 'zoom'],
          ['H', 'drink a potion'],
          ['Enter, /', 'chat (/help for commands)'],
          ['Tab · M · F1 · F3', 'players · map · help · debug'],
      ]

export function Help() {
    const open = useSignal(game.help)
    if (!open) return null
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={() => (game.help.data = false)}>
            <div className="panel pointer-events-auto max-h-full w-full max-w-lg overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
                <div className="panel-title -mx-4 -mt-4 mb-3">┤ how to play ├</div>
                <p className="mb-3 text-sm text-white/70">
                    Everyone online shares this field of glyphs. Monsters roam it — the farther you wander from the center, the nastier they get. Fight
                    them for xp, gold and potions, and chat with whoever else is out there.
                </p>
                <table className="w-full text-sm">
                    <tbody>
                        {KEYS.map(([k, v]) => (
                            <tr key={k} className="align-top">
                                <td className="whitespace-nowrap py-0.5 pr-3 text-lime-300">{k}</td>
                                <td className="text-white/80">{v}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <p className="mt-3 text-xs text-white/50">
                    The center of the map (the yellow square on the minimap) is safe — monsters can&apos;t enter and you heal fast there. Dying sends you back
                    to the center and costs half your gold.
                </p>
                <button className="mt-4 w-full bg-lime-400/15 py-2 text-lime-100 ring-1 ring-lime-300/60" onClick={() => (game.help.data = false)}>
                    [ got it ]
                </button>
            </div>
        </div>
    )
}

export function PlayersPanel() {
    const open = useSignal(game.players)
    const players = useSignal(server.players)
    if (!open) return null
    const rows = [...players.values()].sort((a, b) => Number(b.online) - Number(a.online) || b.level - a.level || b.xp - a.xp).slice(0, 25)
    return (
        <div className="fixed inset-0 z-40 flex items-start justify-center bg-black/40 p-3 pt-16" onClick={() => (game.players.data = false)}>
            <div className="panel pointer-events-auto w-full max-w-md p-3 text-[13px]" onClick={(e) => e.stopPropagation()}>
                <div className="panel-title -mx-3 -mt-3 mb-2">┤ adventurers ├</div>
                <table className="w-full">
                    <thead className="text-left text-white/40">
                        <tr>
                            <th className="font-normal">name</th>
                            <th className="text-right font-normal">lvl</th>
                            <th className="text-right font-normal">kills</th>
                            <th className="text-right font-normal">gold</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((p) => {
                            const hex = p.identity.toHexString()
                            return (
                                <tr key={hex} className={p.online ? '' : 'opacity-40'}>
                                    <td className="max-w-40 truncate py-0.5">
                                        <span className={p.online ? 'text-lime-400' : 'text-white/30'}>•</span> <span style={{ color: p.color }}>{p.name}</span>
                                        {hex === server.myHex && <span className="text-white/40"> (you)</span>}
                                    </td>
                                    <td className="text-right">{p.level}</td>
                                    <td className="text-right">{p.kills}</td>
                                    <td className="text-right">{p.gold}</td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
