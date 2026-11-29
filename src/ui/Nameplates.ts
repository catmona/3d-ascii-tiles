import { renderer } from '../render/Renderer'
import { Player } from '../entities/Player'
import { Enemy } from '../entities/Enemy'

/**
 * Name tags, health bars and chat bubbles as plain DOM over the canvas (crisp text at any zoom).
 * Updated directly every frame — no React re-renders.
 */
const tags = new Map<number, HTMLDivElement>()
let root: HTMLElement | null = null

function el(id: number): HTMLDivElement {
    let d = tags.get(id)
    if (!d) {
        d = document.createElement('div')
        d.className = 'nameplate'
        d.innerHTML = '<div class="np-bubble"></div><div class="np-name"></div><div class="np-hp"><i></i></div>'
        root!.appendChild(d)
        tags.set(id, d)
    }
    return d
}

function text(node: Element, value: string) {
    if (node.textContent !== value) node.textContent = value
}

export function updateNameplates() {
    root ??= document.getElementById('layer-labels')
    if (!root) return
    const seen = new Set<number>()
    const now = performance.now()
    const t = renderer.map.tileSize * renderer.Camera.zoom.data
    const cam = renderer.Camera.transform.data.position

    for (const e of renderer.entities) {
        if (!e.visible) continue
        const p = e.transform.data.position
        if (Math.abs(p.x - cam.x) > 45 || Math.abs(p.y - cam.y) > 45) continue
        const isPlayer = e instanceof Player
        const isEnemy = e instanceof Enemy
        if (!isPlayer && !(isEnemy && e.hp < e.maxHp)) continue

        const z = renderer.map.heightAt(p.x, p.y) + 0.5 + e.lift + e.scale * 1.1
        const s = renderer.project(p.x, p.y, z)
        if (!s.visible) continue
        seen.add(e.id)
        const d = el(e.id)
        d.style.transform = `translate3d(${s.x.toFixed(1)}px, ${(s.y - t * 0.2).toFixed(1)}px, 0) translate(-50%, -100%)`

        const [bubble, name, hp] = d.children
        if (isPlayer) {
            text(name, `${e.name} ${e.level}`)
            ;(name as HTMLElement).style.color = e.color
            ;(name as HTMLElement).style.display = ''
            const showBubble = e.bubble && now < e.bubbleUntil
            text(bubble, showBubble ? e.bubble : '')
            ;(bubble as HTMLElement).style.display = showBubble ? '' : 'none'
        } else {
            ;(name as HTMLElement).style.display = 'none'
            ;(bubble as HTMLElement).style.display = 'none'
        }
        const hurt = e.hp < e.maxHp
        ;(hp as HTMLElement).style.display = hurt ? '' : 'none'
        if (hurt) {
            const f = Math.max(0, e.hp / e.maxHp)
            const bar = hp.firstChild as HTMLElement
            bar.style.width = `${Math.round(f * 100)}%`
            bar.style.background = f > 0.5 ? '#7CFC00' : f > 0.25 ? '#ffd43b' : '#ff4d4d'
        }
    }
    for (const [id, d] of tags) {
        if (!seen.has(id)) {
            d.remove()
            tags.delete(id)
        }
    }
}
