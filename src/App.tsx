import { useState } from 'react';
import type { DifficultyId } from './data/difficulty';
import type { ScenarioId } from './data/types';
import { createGame } from './engine/setup';
import { gameStore } from './engine/store';
import { loadWorld } from './engine/world/generateWorld';
import { GameScreen } from './ui/screens/GameScreen';
import { MainMenu } from './ui/screens/MainMenu';
import { initialUi, uiStore } from './ui/uiStore';

/** Lets the browser paint the loading message before heavy synchronous work. */
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 30));

export default function App() {
  const [inGame, setInGame] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  const start = async (scenario: ScenarioId, difficulty: DifficultyId) => {
    setLoading('Generating the world…');
    await nextFrame();
    const world = await loadWorld();
    setLoading('Placing nations, cities and armies…');
    await nextFrame();
    gameStore.load(createGame(world, scenario, difficulty));
    uiStore.set(initialUi);
    setLoading(null);
    setInGame(true);
  };

  const exit = () => {
    gameStore.load(null);
    setInGame(false);
  };

  return inGame ? <GameScreen onExit={exit} /> : <MainMenu onStart={start} loading={loading} />;
}
