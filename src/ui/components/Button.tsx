import type { ButtonHTMLAttributes } from 'react';
import s from './primitives.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger';
  size?: 'normal' | 'small';
  active?: boolean;
  block?: boolean;
}

export function Button({ variant = 'default', size = 'normal', active, block, className, ...rest }: ButtonProps) {
  const classes = [
    s.button,
    variant === 'primary' && s.primary,
    variant === 'danger' && s.danger,
    size === 'small' && s.small,
    active && s.active,
    block && s.block,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button className={classes} {...rest} />;
}
