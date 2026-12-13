import type { EventKind, GameState } from './types';

const MAX_EVENTS = 200;

export function logEvent(state: GameState, text: string, kind: EventKind, tags: string[] = [], tile?: number) {
  state.events.push({ id: state.nextId++, day: state.day, text, kind, tags, tile });
  if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
}

/** True when the player should see an event (it involves them, or it is global news). */
export function isRelevantToPlayer(state: GameState, tags: string[], kind: EventKind) {
  if (kind === 'nuke' || kind === 'disaster' || tags.length === 0) return true;
  if (!state.player) return kind === 'war' || kind === 'peace';
  return tags.includes(state.player) || kind === 'war';
}
