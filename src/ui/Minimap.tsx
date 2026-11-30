import { useEffect, useRef } from 'react'
import { renderer } from '../render/Renderer'
import { server } from '../net/Server'
import { game } from '../core/Game'
import { hexToRgb } from '../utils/Math'
import { Plant, Region } from '../map/Tile'
import { useSignal } from './useSignal'

// The ground between glyphs by day (the sky's backdrop, see Sky.ts)
const GROUND = [0.17, 0.21, 0.15]
// rgb and how strongly each realm colours its ground on the map
const REALM_TINTS: Partial<Record<Region, number[]>> = {
    [Region.Haunted]: [0.34, 0.1, 0.36, 0.65],
    [Region.Fairy]: [0.78, 0.5, 0.9, 0.5],
}
const TREES = new Set([Plant.Broadleaf, Plant.Pine, Plant.Dead, Plant.Gloom, Plant.Fairy, Plant.Oak, Plant.Birch, Plant.Willow, Plant.Poplar])

export default function Minimap() {
    const big = useSignal(game.map)
    const players = useSignal(server.players)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const coordRef = useRef<HTMLSpanElement>(null)

    useEffect(() => {
        const terrain = document.createElement('canvas')
        let seed: number | null | undefined = undefined
        let raf = 0
        let last = 0
        const draw = (now: number) => {
            raf = requestAnimationFrame(draw)
            if (now - last < 120) return
            last = now
            const map = renderer.map
            const canvas = canvasRef.current
            if (!canvas || map.seed === null) return
            if (map.seed !== seed) {
                seed = map.seed
                terrain.width = map.mapWidth
                terrain.height = map.mapHeight
                const tctx = terrain.getContext('2d')!
                const img = tctx.createImageData(map.mapWidth, map.mapHeight)
                for (let y = 0; y < map.mapHeight; y++) {
                    for (let x = 0; x < map.mapWidth; x++) {
                        const tile = map.map[y][x]
                        // The ground glyph's colour, sunk toward the world's own dark
                        // ground and tinted by its realm, so the map looks like the
                        // place rather than a neon field
                        let [r, g, b] = hexToRgb(tile.color)
                        const tint = REALM_TINTS[tile.region]
                        const sink = tile.liquid ? 0.25 : 0.45
                        r = r * (1 - sink) + GROUND[0] * sink
                        g = g * (1 - sink) + GROUND[1] * sink
                        b = b * (1 - sink) + GROUND[2] * sink
                        if (tint) {
                            r = r * (1 - tint[3]) + tint[0] * tint[3]
                            g = g * (1 - tint[3]) + tint[1] * tint[3]
                            b = b * (1 - tint[3]) + tint[2] * tint[3]
                        }
                        // Woods read darker, and slopes facing the north-west light
                        // brighter, for a hint of relief
                        const wood = TREES.has(tile.plant) ? 0.68 : 1
                        const relief = 1 + (tile.gx + tile.gy) * 0.9
                        const lift = (0.8 + tile.height * 0.08) * wood * Math.max(0.6, Math.min(1.4, relief))
                        const i = (y * map.mapWidth + x) * 4
                        img.data[i] = r * 255 * lift
                        img.data[i + 1] = g * 255 * lift
                        img.data[i + 2] = b * 255 * lift
                        img.data[i + 3] = 255
                    }
                }
                tctx.putImageData(img, 0, 0)
            }
            const ctx = canvas.getContext('2d')!
            const size = canvas.width
            const { x: cx, y: cy } = game.predicted
            const span = big ? map.mapWidth : 72
            const s = size / span
            const ox = big ? 0 : Math.max(0, Math.min(map.mapWidth - span, cx - span / 2))
            const oy = big ? 0 : Math.max(0, Math.min(map.mapHeight - span, cy - span / 2))
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(terrain, ox, oy, span, span, 0, 0, size, size)
            const dot = (x: number, y: number, color: string, r: number) => {
                ctx.fillStyle = color
                ctx.fillRect((x - ox + 0.5) * s - r / 2, (y - oy + 0.5) * s - r / 2, r, r)
            }
            for (const e of server.enemyAt.values()) {
                const p = e.transform.data.position
                if (Math.abs(p.x - cx) < 30 && Math.abs(p.y - cy) < 30) dot(p.x, p.y, '#ff4d4d', Math.max(2, s))
            }
            for (const [hex, p] of server.players.data) {
                if (!p.online || hex === server.myHex) continue
                dot(p.x, p.y, '#000', Math.max(5, s * 2))
                dot(p.x, p.y, p.color, Math.max(3, s * 1.4))
            }
            // safe zone outline around spawn
            ctx.strokeStyle = 'rgba(255,230,128,0.6)'
            const r = server.spawn.safeRadius
            ctx.strokeRect((server.spawn.x - r - ox) * s, (server.spawn.y - r - oy) * s, (2 * r + 1) * s, (2 * r + 1) * s)
            dot(cx, cy, '#000', Math.max(7, s * 2.6))
            dot(cx, cy, Math.floor(now / 400) % 2 ? '#ffffff' : '#7CFC00', Math.max(5, s * 2))
            if (coordRef.current) coordRef.current.textContent = `${Math.round(cx)}, ${Math.round(cy)}`
        }
        raf = requestAnimationFrame(draw)
        return () => cancelAnimationFrame(raf)
    }, [big])

    const online = [...players.values()].filter((p) => p.online).length
    return (
        <div className={`panel pointer-events-auto p-1 ${big ? 'fixed left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2' : ''}`}>
            <canvas
                ref={canvasRef}
                width={big ? 512 : 144}
                height={big ? 512 : 144}
                onClick={() => (game.map.data = !game.map.data)}
                className={big ? 'block size-[min(85vw,75vh,512px)]' : 'block size-24 sm:size-36'}
                style={{ imageRendering: 'pixelated' }}
                title="map (M)"
            />
            <div className="mt-0.5 flex justify-between gap-2 px-0.5 text-[10px] text-white/55">
                <span ref={coordRef} />
                <span>{online} online</span>
            </div>
        </div>
    )
}
