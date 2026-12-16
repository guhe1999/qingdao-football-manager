import { duration } from '../engine/matchSimulator'
import type { MatchEvent } from '../types'
export class ReplayController {
  private anchor = 0
  private virtual = 0
  private speed = 1
  constructor(now: number) {
    this.anchor = now
  }
  time(now: number) {
    return Math.min(duration, this.virtual + Math.max(0, now - this.anchor) * this.speed)
  }
  change(now: number, speed: 0 | 1 | 3 | 6) {
    this.virtual = this.time(now)
    this.anchor = now
    this.speed = speed
  }
  skip() {
    this.virtual = duration
  }
}
export function visible(events: MatchEvent[], time: number) {
  return events.filter((e) => e.virtualTimeMs <= time)
}
