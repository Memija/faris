import { useState } from 'react';
import { DIFFICULTIES, DIFFICULTY_LIST, type DifficultyId } from '../../data/difficulty';
import { SCENARIOS } from '../../data/scenarios';
import type { ScenarioId } from '../../data/types';
import s from './MainMenu.module.css';

interface MainMenuProps {
  onStart: (scenario: ScenarioId, difficulty: DifficultyId) => void;
  loading: string | null;
}

export function MainMenu({ onStart, loading }: MainMenuProps) {
  const [difficulty, setDifficulty] = useState<DifficultyId>('easy');
  const activeDiff = DIFFICULTIES[difficulty];

  return (
    <div className={s.root}>
      <div className={s.hero}>
        <h1 className={s.title}>WORLD CONFLICT</h1>
        <p className={s.tagline}>Grand strategy across a living 3D Earth — economy, politics, armies, rails, airports, docks &amp; nukes.</p>
      </div>
      {loading ? (
        <div className={s.loading}>
          <div className={s.spinner} />
          {loading}
        </div>
      ) : (
        <>
          <div className={s.diffWrap}>
            <div className={s.diffBar}>
              {DIFFICULTY_LIST.map((d) => (
                <button
                  key={d.id}
                  className={`${s.diffBtn} ${difficulty === d.id ? s.diffActive : ''}`}
                  style={difficulty === d.id ? { borderColor: d.color } : undefined}
                  onClick={() => setDifficulty(d.id)}
                >
                  <span>{d.icon}</span>
                  <span>{d.name}</span>
                </button>
              ))}
            </div>
            <p className={s.diffDesc}>{activeDiff.description}</p>
          </div>
          <div className={s.cards}>
            {SCENARIOS.map((sc) => (
              <button key={sc.id} className={s.card} onClick={() => onStart(sc.id, difficulty)}>
                <span className={s.icon}>{sc.icon}</span>
                <span className={s.cardTitle}>{sc.name}</span>
                <span className={s.subtitle}>{sc.subtitle}</span>
                <span className={s.desc}>{sc.description}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className={s.footer}>Choose a difficulty &amp; map, then pick any country and political party.</p>
    </div>
  );
}
