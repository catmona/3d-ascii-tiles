import { SystemType, Vector3 } from '../core/Types'
import { enemyDef } from '../data/entities'
import { Entity } from './Entity'

/** A monster. Mirrors a `monster` row; the server decides everything it does. */
export class Enemy extends Entity {
    public serverId: bigint
    public kind: number
    public hp = 1
    public maxHp = 1
    private readonly phase = Math.random() * 10

    public constructor(serverId: bigint, kind: number, x: number, y: number) {
        super(new Vector3(x, y, 0))
        this.serverId = serverId
        this.kind = kind
        const def = enemyDef(kind)
        this.glyph = def.char
        this.color = def.color
        this.scale = def.scale
        this.systems = [SystemType.Physics]
        this.target = new Vector3(x, y, 0)
        this.glide = 12
    }

    public get name() {
        return enemyDef(this.kind).name
    }

    public Update() {
        const t = performance.now() / 1000 + this.phase
        // bats flutter, slimes bounce
        if (this.kind === 2) this.lift = 0.9 + Math.sin(t * 8) * 0.2
        else if (this.kind === 1) this.lift = Math.abs(Math.sin(t * 3)) * 0.3
    }
}
