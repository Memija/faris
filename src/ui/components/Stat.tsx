import type { ReactNode } from 'react';
import type { Tone } from '../tone';
import s from './primitives.module.css';

interface StatProps {
  label: ReactNode;
  value: ReactNode;
  tone?: Tone;
  title?: string;
}

export function Stat({ label, value, tone, title }: StatProps) {
  return (
    <div className={s.stat} title={title}>
      <span className={s.statLabel}>{label}</span>
      <span className={`${s.statValue} ${tone ? s[tone] : ''}`}>{value}</span>
    </div>
  );
}
