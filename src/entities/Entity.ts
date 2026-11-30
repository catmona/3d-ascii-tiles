import { SystemType, Vector3 } from '../core/Types'
import { Signal } from '../utils/Signal'
import { Transform } from './Transform'
import { damp } from '../utils/Math'

export abstract class Entity {
    public id: number // TODO id grabbing should be automatic
    public transform: Signal<Transform>
    public systems: SystemType[] = []

    // ── how the renderer draws it ──
    public glyph = '?'
    public color = '#ffffff'
    public scale = 1
    public alpha = 1
    /** Extra height above the ground, in height units (bats fly, players hop). */
    public lift = 0
    /** 0..1 white hit flash, decays on its own. */
    public flash = 0
    public visible = true

    /** Where the entity is gliding to (server position); null = stay put. */
    public target: Vector3 | null = null
    /** Interpolation speed toward `target`. */
    public glide = 18
    /** A new target further than this (in tiles, |dx|+|dy|) is a teleport: jump, don't glide. */
    public snapDistance = 4

    public constructor(position: Vector3 = Vector3.Zero) {
        this.id = -1 // Placeholder for ID, should be set by the entity manager
        this.transform = new Signal<Transform>(new Transform(position))
    }

    public Update() {
        // Update logic for the entity
    }

    /** Glide toward the latest server position and decay effects. */
    public UpdatePhysics(deltaTime: number) {
        const p = this.transform.data.position
        if (this.target) {
            const k = damp(this.glide, deltaTime)
            p.x += (this.target.x - p.x) * k
            p.y += (this.target.y - p.y) * k
            if (Math.abs(this.target.x - p.x) + Math.abs(this.target.y - p.y) < 0.002) {
                p.x = this.target.x
                p.y = this.target.y
            }
        }
        if (this.flash > 0) this.flash = Math.max(0, this.flash - deltaTime / 200)
    }

    /** Set the server position: glide there, or snap if it's a teleport. */
    public SetTarget(x: number, y: number) {
        const p = this.transform.data.position
        if (!this.target || Math.abs(p.x - x) + Math.abs(p.y - y) > this.snapDistance) {
            p.x = x
            p.y = y
        }
        this.target = new Vector3(x, y, 0)
    }

    public MoveForward(speed: number) {
        this.transform.data.move(
            -Math.sin(this.transform.data.rotation) * speed,
            -Math.cos(this.transform.data.rotation) * speed,
            0
        )
    }
    public MoveBack(speed: number) {
        this.transform.data.move(
            Math.sin(this.transform.data.rotation) * speed,
            Math.cos(this.transform.data.rotation) * speed,
            0
        )
    }
    public MoveLeft(speed: number) {
        this.transform.data.move(
            -Math.cos(this.transform.data.rotation) * speed,
            Math.sin(this.transform.data.rotation) * speed,
            0
        )
    }
    public MoveRight(speed: number) {
        this.transform.data.move(
            Math.cos(this.transform.data.rotation) * speed,
            -Math.sin(this.transform.data.rotation) * speed,
            0
        )
    }
}
