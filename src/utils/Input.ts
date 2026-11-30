function typing(target: EventTarget | null) {
    const el = (target ?? document.activeElement) as HTMLElement | null
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

// Pixels of wheel scroll that zoom the camera as far as one pinch to `factor` would
// (the camera zooms by exp(wheel * 0.0015), see Camera.Control)
const WHEEL_PER_ZOOM = 1 / 0.0015

/**
 * Keyboard, mouse and touch input for the game canvas. Collects raw input as it
 * arrives; the game reads it once per frame, then calls EndFrame.
 *  - keys: held keys (lower-case), ignored while typing in chat; pressed: went down this frame
 *  - mouse: drag orbits and tilts the camera, wheel zooms (shift+wheel: lens), click = tap
 *  - touch: one-finger drag orbits, pinch zooms, tap = walk to / inspect a tile
 *  - virtual: direction from the on-screen D-pad
 */
export class InputController {
    public keys = new Set<string>()
    public pressed = new Set<string>()
    public drag = { x: 0, y: 0 } // pointer movement this frame while dragging
    public wheel = 0 // scroll this frame
    /** Direction keys in press order; the most recent one wins. */
    public dirStack: string[] = []
    /** On-screen D-pad direction [forward, right], or null. */
    public virtual: [number, number] | null = null

    public onPress: ((key: string, e: KeyboardEvent) => void) | null = null
    public onTap: ((cssX: number, cssY: number) => void) | null = null
    public onHover: ((cssX: number, cssY: number) => void) | null = null

    public static readonly DIRS: Record<string, [number, number]> = {
        w: [1, 0],
        arrowup: [1, 0],
        s: [-1, 0],
        arrowdown: [-1, 0],
        a: [0, -1],
        arrowleft: [0, -1],
        d: [0, 1],
        arrowright: [0, 1],
    }

    /** Physical key (e.code) → the key name it pressed, so a keyup releases the right name even if Shift changed in between. */
    private held = new Map<string, string>()
    private pointers = new Map<number, { x: number; y: number; startX: number; startY: number; t: number }>()
    private pinchDist = 0
    private dragged = false

    public constructor() {
        window.addEventListener('keydown', (e) => {
            if (typing(e.target)) return
            const k = e.key.toLowerCase()
            if (k === 'tab' || k === ' ' || k.startsWith('arrow') || k === 'f1') e.preventDefault()
            if (this.held.has(e.code) || this.keys.has(k)) return
            this.held.set(e.code, k)
            this.keys.add(k)
            this.pressed.add(k)
            if (k in InputController.DIRS) this.dirStack.push(k)
            this.onPress?.(k, e)
        })
        window.addEventListener('keyup', (e) => {
            const k = this.held.get(e.code) ?? e.key.toLowerCase()
            this.held.delete(e.code)
            this.release(k)
        })
        window.addEventListener('blur', () => this.clear())
        window.addEventListener('focusin', (e) => {
            if (typing(e.target)) this.clear()
        })

        const canvas = document.getElementById('layer-game') as HTMLCanvasElement
        canvas.addEventListener('contextmenu', (e) => e.preventDefault())
        canvas.addEventListener(
            'wheel',
            (e) => {
                e.preventDefault()
                // Browsers report shift+scroll as horizontal scrolling
                this.wheel += e.deltaY || e.deltaX
            },
            { passive: false }
        )
        canvas.addEventListener('pointerdown', (e) => {
            ;(document.activeElement as HTMLElement | null)?.blur?.()
            canvas.setPointerCapture(e.pointerId)
            this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, t: performance.now() })
            this.dragged = false
            if (this.pointers.size === 2) this.pinchDist = this.spread()
        })
        canvas.addEventListener('pointermove', (e) => {
            const p = this.pointers.get(e.pointerId)
            if (!p) {
                if (e.pointerType === 'mouse') this.onHover?.(e.clientX, e.clientY)
                return
            }
            const dx = e.clientX - p.x
            const dy = e.clientY - p.y
            p.x = e.clientX
            p.y = e.clientY
            if (Math.abs(p.x - p.startX) + Math.abs(p.y - p.startY) > 8) this.dragged = true
            if (this.pointers.size === 2) {
                const d = this.spread()
                if (this.pinchDist > 0 && d > 0) this.zoom(d / this.pinchDist)
                this.pinchDist = d
                return
            }
            // Any drag past the tap threshold orbits the camera (and is then not a tap)
            if (this.dragged) {
                this.drag.x += dx
                this.drag.y += dy
            }
        })
        const end = (e: PointerEvent) => {
            const p = this.pointers.get(e.pointerId)
            this.pointers.delete(e.pointerId)
            if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
            if (this.pointers.size < 2) this.pinchDist = 0
            if (p && !this.dragged && e.button === 0 && performance.now() - p.t < 500 && e.type === 'pointerup') this.onTap?.(e.clientX, e.clientY)
        }
        canvas.addEventListener('pointerup', end)
        canvas.addEventListener('pointercancel', end)
    }

    private spread() {
        const [a, b] = [...this.pointers.values()]
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
    }

    /** Zoom in (factor > 1) or out, as a pinch or the +/- buttons do. */
    public zoom(factor: number) {
        this.wheel -= Math.log(factor) * WHEEL_PER_ZOOM
    }

    private release(k: string) {
        this.keys.delete(k)
        const i = this.dirStack.indexOf(k)
        if (i >= 0) this.dirStack.splice(i, 1)
    }

    private clear() {
        this.held.clear()
        this.keys.clear()
        this.dirStack.length = 0
    }

    /** [forward, right] intent from keys or the D-pad. */
    public direction(): [number, number] | null {
        for (let i = this.dirStack.length - 1; i >= 0; i--) {
            const k = this.dirStack[i]
            if (this.keys.has(k)) return InputController.DIRS[k]
        }
        return this.virtual
    }

    public EndFrame() {
        this.pressed.clear()
        this.drag.x = 0
        this.drag.y = 0
        this.wheel = 0
    }
}

export const input = new InputController()
