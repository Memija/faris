import type { GameState } from './types';
import { runAI } from './systems/ai';
import { resolveCombat } from './systems/combat';
import { monthlyOpinionDrift, weeklyDiplomacy } from './systems/diplomacy';
import { dailyDisasters } from './systems/disasters';
import { dailyEconomy, monthlyEconomy } from './systems/economy';
import { moveUnits, rebuildUnitIndex } from './systems/movement';
import { dailyProduction } from './systems/production';
import { dailyResearch } from './systems/research';
import { monthOf } from './systems/seasons';
import { dailyStability, monthlyCivilWarCheck } from './systems/stability';
import { refreshAllStats } from './systems/stats';
import { cleanupDeadNations } from './systems/territory';
import { tickProjectiles } from './systems/weapons';

/** Advances the world by one day. System order matters and is defined only here. */
export function tick(state: GameState) {
  if (state.gameOver) return;
  const previousMonth = monthOf(state);
  state.day++;
  rebuildUnitIndex(state);
  moveUnits(state);
  resolveCombat(state);
  tickProjectiles(state);
  dailyProduction(state);
  dailyEconomy(state);
  dailyResearch(state);
  dailyStability(state);
  dailyDisasters(state);
  runAI(state);
  cleanupDeadNations(state);
  if (state.day % 7 === 0) weeklyDiplomacy(state);
  if (monthOf(state) !== previousMonth) {
    monthlyEconomy(state);
    monthlyCivilWarCheck(state);
    monthlyOpinionDrift(state);
  }
  refreshAllStats(state);
}
