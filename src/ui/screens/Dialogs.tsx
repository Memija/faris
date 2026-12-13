import { respondToPeaceOffer } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { PEACE_TERM_LABELS } from '../../engine/systems/diplomacy';
import { Button } from '../components/Button';
import { Modal, Muted, Row } from '../components/Layout';
import { Panel } from '../components/Panel';
import { useGame, useUi } from '../hooks/useStore';
import { uiStore } from '../uiStore';
import s from './hud.module.css';

export function PeaceOfferDialog() {
  const offer = useGame((state) => {
    const o = state.peaceOffers.find((p) => p.to === state.player);
    if (!o) return null;
    return { ...o, fromName: state.nations[o.from]?.name ?? o.from, winnerName: o.winner ? state.nations[o.winner]?.name : null };
  });
  if (!offer) return null;
  const weWin = offer.winner === offer.to;
  return (
    <Modal>
      <Panel title="🕊️ Peace Offer">
        <p>
          <b>{offer.fromName}</b> proposes peace: <b>{PEACE_TERM_LABELS[offer.term]}</b>
          {offer.winnerName && ` in favour of ${offer.winnerName}`}.
        </p>
        <Muted>{weWin ? 'You keep the land you occupy.' : 'You would lose the provinces they occupy.'}</Muted>
        <Row>
          <Button variant="primary" onClick={() => gameStore.run(respondToPeaceOffer, offer.id, true)}>Accept</Button>
          <Button onClick={() => gameStore.run(respondToPeaceOffer, offer.id, false)}>Reject</Button>
        </Row>
      </Panel>
    </Modal>
  );
}

export function GameOverDialog({ onExit }: { onExit: () => void }) {
  const over = useGame((state) => state.gameOver);
  if (!over) return null;
  const chooseAnother = () => {
    const st = gameStore.state;
    if (st) {
      st.player = null;
      st.gameOver = false;
    }
    gameStore.setSpeed(0);
    uiStore.set({ tab: null, selectedUnits: [] });
  };
  return (
    <Modal>
      <Panel title="💀 Your nation has fallen">
        <p>Your country no longer exists. History will remember you… or not.</p>
        <Row>
          <Button variant="primary" onClick={chooseAnother}>Continue as another nation</Button>
          <Button onClick={onExit}>Main menu</Button>
        </Row>
      </Panel>
    </Modal>
  );
}

export function HelpDialog() {
  const show = useUi((u) => u.showHelp);
  if (!show) return null;
  return (
    <Modal>
      <Panel title="❓ How to play" onClose={() => uiStore.set({ showHelp: false })}>
        <ul className={s.help}>
          <li><kbd>Left drag</kbd> pan the map · <kbd>Wheel</kbd> zoom (zoom far in to see cities, people, police and animals)</li>
          <li><kbd>Click</kbd> a province/city to inspect it · click your city to build, recruit and upgrade its tier</li>
          <li><kbd>Click</kbd> your units to select · <kbd>Shift</kbd>+drag box-select · <kbd>Right click</kbd> move / attack</li>
          <li>Moving land units into enemy land captures it. Units that enter the sea become transport ships.</li>
          <li><kbd>Space</kbd> pause · <kbd>1</kbd>–<kbd>5</kbd> game speed · <kbd>Esc</kbd> clear selection</li>
          <li>Occupy all of an enemy's cities to force them to accept annexation or puppeting.</li>
          <li>High taxes, unpopular laws, unjustified wars and nukes reduce stability. Below 22% civil war can break out.</li>
          <li>Control the right cities to form historic nations (e.g. Germany → German Empire) in the Politics tab.</li>
        </ul>
      </Panel>
    </Modal>
  );
}
