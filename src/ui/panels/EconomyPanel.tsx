import { formatMoney, formatPeople, formatPercent, formatSigned } from '../../core/format';
import { BALANCE } from '../../data/balance';
import { setTaxRate } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { netBudget } from '../../engine/systems/economy';
import { Section } from '../components/Layout';
import { Stat } from '../components/Stat';
import { toneFor } from '../tone';
import { usePlayer } from '../hooks/useStore';
import { DecisionList } from './DecisionList';

export function EconomyPanel() {
  const n = usePlayer();
  if (!n) return null;
  const s = n.stats;
  const debtRatio = s.gdp > 0 ? (n.debt / s.gdp) * 100 : 0;
  const taxDelta = n.taxRate - BALANCE.neutralTaxRate;
  const taxStability = taxDelta > 0 ? -taxDelta * BALANCE.taxStabilityPenalty : -taxDelta * BALANCE.lowTaxStabilityBonus;
  return (
    <>
      <Section title="National Economy">
        <Stat label="GDP" value={formatMoney(s.gdp)} />
        <Stat label="GDP growth" value={`${formatSigned(s.gdpGrowth)}% / yr`} tone={toneFor(s.gdpGrowth, 1.5, 0)} />
        <Stat label="Population" value={formatPeople(s.population)} />
        <Stat label="GDP per capita" value={`$${Math.round((s.gdp * 1e9) / Math.max(1, s.population)).toLocaleString()}`} />
        <Stat label="Inflation" value={formatPercent(n.inflation)} tone={n.inflation > 6 ? 'bad' : undefined} />
        <Stat label="Unemployment" value={formatPercent(n.unemployment)} tone={n.unemployment > 9 ? 'bad' : undefined} />
      </Section>
      <Section title="Taxes" extra={<span>{formatPercent(n.taxRate * 100, 0)}</span>}>
        <input
          type="range"
          min={5}
          max={60}
          value={Math.round(n.taxRate * 100)}
          onChange={(e) => gameStore.run(setTaxRate, Number(e.target.value) / 100)}
        />
        <Stat label="Stability effect" value={formatSigned(taxStability)} tone={taxStability >= 0 ? 'good' : 'bad'} />
      </Section>
      <Section title="Yearly Budget">
        <Stat label="Tax income" value={formatMoney(s.income)} tone="good" />
        <Stat label="Civilian spending" value={`-${formatMoney(s.civilianSpending)}`} />
        <Stat label="Military upkeep" value={`-${formatMoney(s.militaryUpkeep)}`} />
        <Stat label="Debt interest" value={`-${formatMoney(s.interest)}`} />
        {s.tribute !== 0 && <Stat label="Puppet tribute" value={formatMoney(s.tribute)} tone={s.tribute > 0 ? 'good' : 'bad'} />}
        <Stat label="Net balance" value={`${formatMoney(netBudget(n))}/yr`} tone={netBudget(n) >= 0 ? 'good' : 'bad'} />
        <Stat label="Treasury" value={formatMoney(n.money)} />
        <Stat label="National debt" value={`${formatMoney(n.debt)} (${debtRatio.toFixed(0)}% GDP)`} tone={debtRatio > 100 ? 'bad' : undefined} />
      </Section>
      <Section title="Manpower">
        <Stat label="Available" value={formatPeople(n.manpower)} />
        <Stat label="Maximum" value={formatPeople(s.manpowerCap)} />
      </Section>
      <Section title="Economic Decisions">
        <DecisionList categories={['economy']} />
      </Section>
    </>
  );
}
