/** Fires at most once per `intervalMs` while `ready(now)` is polled — used for held-key movement. */
export class Repeater {
    private nextAt = 0

    public constructor(public intervalMs: number) {}

    public ready(now: number): boolean {
        return now >= this.nextAt
    }

    public fire(now: number, intervalMs = this.intervalMs) {
        this.nextAt = now + intervalMs
    }

    public reset() {
        this.nextAt = 0
    }
}

/** Rolling average of frame times → FPS. */
export class FrameTimer {
    private readonly samples: number[] = []

    public constructor(private readonly size = 60) {}

    public push(dtMs: number): number {
        this.samples.push(dtMs)
        if (this.samples.length > this.size) this.samples.shift()
        const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length
        return avg > 0 ? 1000 / avg : 0
    }
}
