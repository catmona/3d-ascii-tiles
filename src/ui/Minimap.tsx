import { useEffect, useRef } from 'react'
import { renderer } from '../render/Renderer'
import { server } from '../net/Server'
import { game } from '../core/Game'
import { hexToRgb } from '../utils/Math'
import { useSignal } from './useSignal'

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
                        const [r, g, b] = hexToRgb(tile.color)
                        const lift = 0.55 + tile.height * 0.15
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
