import { Emitter } from '../core/emitter';
import { BALANCE } from '../data/balance';
import type { CommandResult } from './commands';
import { tick } from './simulation';
import type { GameState } from './types';

export interface Toast {
  id: number;
  text: string;
  ok: boolean;
}

type Command<A extends unknown[]> = (state: GameState, ...args: A) => CommandResult;

/** Owns the running game. UI reads `state` and calls `run(command, ...)` to act. */
export class GameStore extends Emitter {
  state: GameState | null = null;
  speed = 0;
  private lastSpeed = 2;
  toast: Toast | null = null;
  private accumulator = 0;

  load(state: GameState | null) {
    this.state = state;
    this.speed = 0;
    this.emit();
  }

  run<A extends unknown[]>(command: Command<A>, ...args: A): CommandResult {
    if (!this.state) return { ok: false, message: 'No game running' };
    const result = command(this.state, ...args);
    if (result.message) this.toast = { id: Date.now(), text: result.message, ok: result.ok };
    this.emit();
    return result;
  }

  setSpeed(speed: number) {
    if (speed > 0) this.lastSpeed = speed;
    this.speed = speed;
    this.emit();
  }

  togglePause() {
    this.setSpeed(this.speed === 0 ? this.lastSpeed : 0);
  }

  /** Called every animation frame with elapsed seconds. Returns true when days advanced. */
  advance(seconds: number): boolean {
    const state = this.state;
    if (!state || this.speed === 0 || state.gameOver) return false;
    this.accumulator += seconds * BALANCE.ticksPerSecondBySpeed[this.speed];
    let ticks = 0;
    const started = performance.now();
    while (this.accumulator >= 1 && performance.now() - started < 40) {
      tick(state);
      this.accumulator -= 1;
      ticks++;
    }
    this.accumulator = Math.min(this.accumulator, 2);
    return ticks > 0;
  }
}

export const gameStore = new GameStore();
