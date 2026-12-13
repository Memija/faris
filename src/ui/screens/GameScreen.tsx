import { MapView } from '../map/MapView';
import { TopBar } from '../panels/TopBar';
import { usePlayer } from '../hooks/useStore';
import { GameOverDialog, HelpDialog, PeaceOfferDialog } from './Dialogs';
import { EventLog } from './EventLog';
import { MapModes, TargetingHint, Toast } from './HudWidgets';
import { NationPicker } from './NationPicker';
import { SelectionPanel } from './SelectionPanel';
import { SideMenu } from './SideMenu';
import s from './hud.module.css';

export function GameScreen({ onExit }: { onExit: () => void }) {
  const player = usePlayer();
  return (
    <div className={s.root}>
      <MapView />
      <TopBar onExit={onExit} />
      {player ? <SideMenu /> : <NationPicker />}
      <SelectionPanel />
      {player && <EventLog />}
      <MapModes />
      <TargetingHint />
      <Toast />
      <PeaceOfferDialog />
      <GameOverDialog onExit={onExit} />
      <HelpDialog />
    </div>
  );
}
