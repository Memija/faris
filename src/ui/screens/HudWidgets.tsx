import { gameStore } from '../../engine/store';
import { MAP_MODES } from '../../render/terrain';
import { Button } from '../components/Button';
import { useGame, useUi } from '../hooks/useStore';
import { clearSelection, uiStore } from '../uiStore';
import s from './hud.module.css';

export function MapModes() {
  const mode = useUi((u) => u.mapMode);
  return (
    <div className={s.mapModes}>
      {MAP_MODES.map((m) => (
        <Button key={m.id} active={mode === m.id} title={m.label} onClick={() => uiStore.set({ mapMode: m.id })}>
          {m.icon} {m.label}
        </Button>
      ))}
    </div>
  );
}

export function TargetingHint() {
  const targeting = useUi((u) => u.targeting);
  const selectedCount = useUi((u) => u.selectedUnits.length);
  if (targeting) {
    return (
      <div className={s.targetHint}>
        {targeting.nuclear ? '☢️ Select a target for the NUCLEAR strike' : '🚀 Select a missile target'}
        <Button size="small" onClick={() => uiStore.set({ targeting: null })}>
          Cancel (Esc)
        </Button>
      </div>
    );
  }
  if (selectedCount > 0) {
    return (
      <div className={s.moveHint}>
        🪖 {selectedCount} unit(s) selected — click anywhere on the map to move or attack
        <Button size="small" onClick={clearSelection}>
          Deselect (Esc)
        </Button>
      </div>
    );
  }
  return null;
}

export function Toast() {
  useGame((st) => st.day);
  const toast = gameStore.toast;
  if (!toast) return null;
  // The CSS animation fades the toast out; a new id restarts it.
  return (
    <div key={toast.id} className={`${s.toast} ${toast.ok ? '' : s.toastBad}`}>
      {toast.text}
    </div>
  );
}
