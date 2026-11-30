import { useRef } from 'react'
import { input } from '../utils/Input'
import { game } from '../core/Game'
import { server } from '../net/Server'
import { useSignal } from './useSignal'

/** Hold-to-walk D-pad: directions are camera-relative, like WASD. */
function DPad() {
    const active = useRef<string | null>(null)
    const set = (dir: [number, number] | null, id: string | null) => {
        active.current = id
        input.virtual = dir
    }
    const pad = (id: string, label: string, dir: [number, number], cls: string) => (
        <button
            key={id}
            aria-label={id}
            className={`dpad-btn absolute flex size-14 items-center justify-center text-xl ${cls}`}
            onPointerDown={(e) => {
                try {
                    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
                } catch {
                    /* synthetic or already-released pointer */
                }
                set(dir, id)
            }}
            onPointerUp={() => set(null, null)}
            onPointerCancel={() => set(null, null)}
            onContextMenu={(e) => e.preventDefault()}
        >
            {label}
        </button>
    )
    return (
        <div className="pointer-events-auto relative size-[10.5rem] select-none">
            {pad('up', '▲', [1, 0], 'left-1/2 top-0 -translate-x-1/2')}
            {pad('down', '▼', [-1, 0], 'bottom-0 left-1/2 -translate-x-1/2')}
            {pad('left', '◄', [0, -1], 'left-0 top-1/2 -translate-y-1/2')}
            {pad('right', '►', [0, 1], 'right-0 top-1/2 -translate-y-1/2')}
            <div className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-lime-300/50">@</div>
        </div>
    )
}

/** Touch layout: D-pad bottom-left, sweep + potion bottom-right. */
export default function TouchControls() {
    const me = useSignal(server.me)
    return (
        <>
            <div className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-20">
                <DPad />
            </div>
            <div className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-20 flex items-end gap-3">
                <button
                    className="action-btn"
                    aria-label="Sweep"
                    onPointerDown={() => (input.sweeping = true)}
                    onPointerUp={() => (input.sweeping = false)}
                    onPointerCancel={() => (input.sweeping = false)}
                    onPointerLeave={() => (input.sweeping = false)}
                    onContextMenu={(e) => e.preventDefault()}
                >
                    <span className="text-xl text-sky-200">)</span>
                    <span>sweep</span>
                </button>
                <button className="action-btn" onClick={() => game.drink()} aria-label="Drink potion">
                    <span className="text-xl text-pink-400">!</span>
                    <span>×{me?.potions ?? 0}</span>
                </button>
            </div>
        </>
    )
}
