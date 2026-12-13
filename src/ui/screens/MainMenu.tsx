import { SCENARIOS } from '../../data/scenarios';
import type { ScenarioId } from '../../data/types';
import s from './MainMenu.module.css';

interface MainMenuProps {
  onStart: (scenario: ScenarioId) => void;
  loading: string | null;
}

export function MainMenu({ onStart, loading }: MainMenuProps) {
  return (
    <div className={s.root}>
      <div className={s.hero}>
        <h1 className={s.title}>WORLD CONFLICT</h1>
        <p className={s.tagline}>Grand strategy across a living Earth — economy, politics, armies, navies and nukes.</p>
      </div>
      {loading ? (
        <div className={s.loading}>
          <div className={s.spinner} />
          {loading}
        </div>
      ) : (
        <div className={s.cards}>
          {SCENARIOS.map((sc) => (
            <button key={sc.id} className={s.card} onClick={() => onStart(sc.id)}>
              <span className={s.icon}>{sc.icon}</span>
              <span className={s.cardTitle}>{sc.name}</span>
              <span className={s.subtitle}>{sc.subtitle}</span>
              <span className={s.desc}>{sc.description}</span>
            </button>
          ))}
        </div>
      )}
      <p className={s.footer}>Choose a map, then pick any country in the world.</p>
    </div>
  );
}
