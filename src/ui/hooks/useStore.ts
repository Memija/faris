import { useSyncExternalStore } from 'react';
import { gameStore } from '../../engine/store';
import type { GameState, Nation } from '../../engine/types';
import { uiStore, type UiState } from '../uiStore';

/** Re-renders when the game store emits; returns the selected value from the live state. */
export function useGame<T>(selector: (state: GameState) => T): T | null {
  useSyncExternalStore(gameStore.subscribe, gameStore.getVersion);
  return gameStore.state ? selector(gameStore.state) : null;
}

/** The player's nation (or null in spectator / picker mode). */
export function usePlayer(): Nation | null {
  return useGame((s) => (s.player ? s.nations[s.player] : null)) ?? null;
}

export function useUi<T>(selector: (ui: UiState) => T): T {
  useSyncExternalStore(uiStore.subscribe, uiStore.getVersion);
  return selector(uiStore.get());
}

/** Game speed is store-level (not part of GameState). */
export function useSpeed(): number {
  useSyncExternalStore(gameStore.subscribe, gameStore.getVersion);
  return gameStore.speed;
}
