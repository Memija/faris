import type { ReactNode } from 'react';
import s from './primitives.module.css';

interface PanelProps {
  title: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}

export function Panel({ title, icon, actions, onClose, className, children }: PanelProps) {
  return (
    <section className={`${s.panel} ${className ?? ''}`}>
      <header className={s.panelHeader}>
        {icon}
        <span className={s.panelTitle}>{title}</span>
        {actions}
        {onClose && (
          <button className={s.close} onClick={onClose} aria-label="Close">
            ×
          </button>
        )}
      </header>
      <div className={s.panelBody}>{children}</div>
    </section>
  );
}
