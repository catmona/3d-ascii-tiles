export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Frame-rate independent exponential smoothing factor for a given half-life-ish rate. */
export const damp = (rate: number, dtMs: number) => 1 - Math.exp(-rate * (dtMs / 1000))

/** Stable integer hash of a grid position → [0, 2^32). */
export function hash2(x: number, y: number, salt = 0): number {
    let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return h >>> 0
}

const rgbCache = new Map<string, [number, number, number]>()
/** '#rrggbb' → [r, g, b] in 0..1. */
export function hexToRgb(hex: string): [number, number, number] {
    let c = rgbCache.get(hex)
    if (!c) {
        const v = parseInt(hex.slice(1, 7), 16)
        c = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
        rgbCache.set(hex, c)
    }
    return c
}
