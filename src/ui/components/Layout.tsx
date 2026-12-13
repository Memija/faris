import type { ReactNode } from 'react';
import s from './primitives.module.css';

interface BarProps {
  /** 0..100 */
  value: number;
  color?: string;
}

/** Colour scales from red to green unless a colour is given. */
export function Bar({ value, color }: BarProps) {
  const v = Math.max(0, Math.min(100, value));
  const fill = color ?? `hsl(${(v / 100) * 120} 65% 48%)`;
  return (
    <div className={s.bar}>
      <div className={s.barFill} style={{ width: `${v}%`, background: fill }} />
    </div>
  );
}

export function Section({ title, extra, children }: { title: ReactNode; extra?: ReactNode; children: ReactNode }) {
  return (
    <div className={s.section}>
      <div className={s.sectionTitle}>
        <span>{title}</span>
        {extra}
      </div>
      {children}
    </div>
  );
}

export function NationBadge({ color }: { color: string }) {
  return <span className={s.badge} style={{ background: color }} />;
}

export function Card({ title, children }: { title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={s.card}>
      {title && <div className={s.cardTitle}>{title}</div>}
      {children}
    </div>
  );
}

export const Muted = ({ children }: { children: ReactNode }) => <span className={s.muted}>{children}</span>;
export const Row = ({ children }: { children: ReactNode }) => <div className={s.row}>{children}</div>;
export const Grid2 = ({ children }: { children: ReactNode }) => <div className={s.grid2}>{children}</div>;
export const Tabs = ({ children }: { children: ReactNode }) => <div className={s.tabs}>{children}</div>;

export function Modal({ children }: { children: ReactNode }) {
  return (
    <div className={s.overlay}>
      <div className={s.modal}>{children}</div>
    </div>
  );
}
