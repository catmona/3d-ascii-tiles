import { Tile } from './Tile'

/** Small seeded PRNG (mulberry32) so every player generates the identical map from the server's seed. */
function seededRandom(seed: number) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export class TileMap {
    public tileSize: number
    public mapWidth: number
    public mapHeight: number
    public map: Tile[][]
    public chars = ['.', ',', '`', '·']
    public colors = ['#228B22', '#2E8B57', '#6B8E23', '#556B2F', '#7CFC00']
    /** Seed the map was generated from (null = local Math.random backdrop before connecting). */
    public seed: number | null = null

    public constructor(tileSize: number, mapWidth: number, mapHeight: number, seed: number | null = null) {
        this.tileSize = tileSize
        this.mapWidth = mapWidth
        this.mapHeight = mapHeight
        this.map = []
        this.generate(seed)
    }

    /** (Re)builds the map. Same algorithm as always — only the random source is seedable. */
    public generate(seed: number | null) {
        this.seed = seed
        const random = seed === null ? Math.random : seededRandom(seed)
        this.map = []

        for (let y = 0; y < this.mapHeight; y++) {
            const row: Tile[] = []
            for (let x = 0; x < this.mapWidth; x++) {
                row.push(
                    new Tile(
                        this.chars[Math.floor(random() * this.chars.length)],
                        this.colors[Math.floor(random() * this.colors.length)],
                        Math.floor(random() * 2) // small variation
                    )
                )
            }
            this.map.push(row)
        }
    }

    public inBounds(x: number, y: number) {
        return x >= 0 && y >= 0 && x < this.mapWidth && y < this.mapHeight
    }

    public get(x: number, y: number): Tile | undefined {
        return this.inBounds(x, y) ? this.map[y][x] : undefined
    }

    public heightAt(x: number, y: number): number {
        return this.get(Math.round(x), Math.round(y))?.height ?? 0
    }
}
