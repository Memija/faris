import { Store } from '../core/emitter';
import type { StrikeSource } from '../engine/systems/weapons';
import type { MapMode } from '../render/terrain';

export type TabId = 'economy' | 'politics' | 'military' | 'research' | 'diplomacy';

export interface UiState {
  selectedUnits: number[];
  selectedProvince: number | null;
  selectedNation: string | null;
  mapMode: MapMode;
  tab: TabId | null;
  targeting: { source: StrikeSource; nuclear: boolean } | null;
  /** Bumped to make the map fly to a tile. */
  cameraTarget: { tile: number; nonce: number } | null;
  showHelp: boolean;
}

export const initialUi: UiState = {
  selectedUnits: [],
  selectedProvince: null,
  selectedNation: null,
  mapMode: 'political',
  tab: null,
  targeting: null,
  cameraTarget: null,
  showHelp: false,
};

export const uiStore = new Store<UiState>(initialUi);

export const flyTo = (tile: number) => uiStore.set({ cameraTarget: { tile, nonce: Date.now() } });
export const clearSelection = () => uiStore.set({ selectedUnits: [], selectedProvince: null, targeting: null });
