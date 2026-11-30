/** Floating world-space text (damage numbers, loot, "LEVEL 3"), drawn as glyphs by the renderer. */
export interface FloatingText {
    text: string
    color: string
    x: number
    y: number
    z: number
    scale: number
    born: number
    life: number
    drift: number
    rise: number // tiles it climbs over its life
}

export class Effects {
    public items: FloatingText[] = []

    public spawn(text: string, color: string, x: number, y: number, z: number, scale = 0.7, life = 1000, rise = 2.2) {
        const now = performance.now()
        // Stack simultaneous texts on the same tile instead of overlapping them.
        const stacked = this.items.filter((f) => f.x === x && f.y === y && now - f.born < 250).length
        this.items.push({ text, color, x, y, z: z + stacked * 0.9, scale, born: now, life, drift: (Math.random() - 0.5) * 0.5, rise })
        if (this.items.length > 80) this.items.shift()
    }

    public prune(now: number) {
        if (this.items.length) this.items = this.items.filter((f) => now - f.born < f.life)
    }
}

export const effects = new Effects()
