/**
 * Glyph atlas: every character drawn once, in white, into a grid on a canvas. The renderer tints
 * glyphs per vertex, so any char can be drawn in any color without growing the atlas.
 */
export class GlyphAtlas {
    public readonly canvas: HTMLCanvasElement
    public readonly cell: number
    public readonly cols: number
    public readonly rows: number
    /** Bumped whenever a glyph is added — the renderer re-uploads the texture. */
    public version = 0

    private readonly ctx: CanvasRenderingContext2D
    private readonly index = new Map<string, number>()

    public constructor(chars: Iterable<string>, cell = 64, cols = 16, rows = 16) {
        this.cell = cell
        this.cols = cols
        this.rows = rows
        this.canvas = document.createElement('canvas')
        this.canvas.width = cell * cols
        this.canvas.height = cell * rows
        this.ctx = this.canvas.getContext('2d')!
        this.ctx.font = `${Math.round(cell * 0.82)}px "DejaVu Sans Mono", Menlo, Consolas, "Courier New", monospace`
        this.ctx.textAlign = 'center'
        this.ctx.textBaseline = 'middle'
        this.ctx.fillStyle = '#ffffff'
        for (const ch of chars) this.slot(ch)
    }

    /** Atlas slot for a char, drawing it on first use. */
    public slot(char: string): number {
        let i = this.index.get(char)
        if (i !== undefined) return i
        i = this.index.size
        if (i >= this.cols * this.rows) return this.index.get('?') ?? 0
        this.index.set(char, i)
        const x = (i % this.cols) * this.cell
        const y = Math.floor(i / this.cols) * this.cell
        const full = char === '█' || char === '▓' || char === '░'
        if (full) {
            // Block glyphs fill the whole cell so terrain columns have no seams.
            this.ctx.globalAlpha = char === '█' ? 1 : char === '▓' ? 0.8 : 0.45
            this.ctx.fillRect(x, y, this.cell, this.cell)
            this.ctx.globalAlpha = 1
        } else {
            this.ctx.fillText(char, x + this.cell / 2, y + this.cell / 2 + this.cell * 0.04)
        }
        this.version++
        return i
    }

    /** UV rect [u0, v0, u1, v1] of a slot, inset half a texel to avoid bleeding. */
    public uv(slot: number, out: Float32Array) {
        const w = this.canvas.width
        const h = this.canvas.height
        const x = (slot % this.cols) * this.cell
        const y = Math.floor(slot / this.cols) * this.cell
        out[0] = (x + 0.5) / w
        out[1] = (y + 0.5) / h
        out[2] = (x + this.cell - 0.5) / w
        out[3] = (y + this.cell - 0.5) / h
    }
}
