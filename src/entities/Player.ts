import { SystemType, Vector3 } from '../core/Types'
import { PLAYER_CHAR } from '../data/entities'
import { Entity } from './Entity'

/** Any adventurer in the world — you or someone else. Mirrors a `player` row. */
export class Player extends Entity {
    public identity: string
    public name = ''
    public level = 1
    public hp = 1
    public maxHp = 1
    public online = true
    public isLocal = false
    /** Chat bubble text + when it expires. */
    public bubble = ''
    public bubbleUntil = 0

    // bump animation when attacking/harvesting
    private bumpDx = 0
    private bumpDy = 0
    private bumpT = 1

    public constructor(identity: string, x: number, y: number) {
        super(new Vector3(x, y, 0))
        this.identity = identity
        this.glyph = PLAYER_CHAR
        this.systems = [SystemType.Physics]
        this.target = new Vector3(x, y, 0)
        this.glide = 22
        this.snapDistance = 12 // a sprinting player moves ~3 tiles between updates
    }

    public Bump(dx: number, dy: number) {
        this.bumpDx = dx
        this.bumpDy = dy
        this.bumpT = 0
    }

    /** Sprite offset for the bump lunge (added at render time, not to the real position). */
    public get bumpOffset(): [number, number] {
        if (this.bumpT >= 1) return [0, 0]
        const k = Math.sin(this.bumpT * Math.PI) * 0.35
        return [this.bumpDx * k, this.bumpDy * k]
    }

    public UpdatePhysics(deltaTime: number) {
        const p = this.transform.data.position
        const before = Math.abs((this.target?.x ?? p.x) - p.x) + Math.abs((this.target?.y ?? p.y) - p.y)
        super.UpdatePhysics(deltaTime)
        if (this.bumpT < 1) this.bumpT = Math.min(1, this.bumpT + deltaTime / 180)
        // little hop while walking
        this.lift = before > 0.05 ? Math.min(0.25, before * 0.35) : 0
    }
}
