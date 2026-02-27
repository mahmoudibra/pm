import clsx from 'clsx';
import { Icon, type IconName } from './Icon';

type ButtonProps = {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLButtonElement>) => void;
  variant?: 'filled' | 'outlined' | 'text';
  color?: 'primary' | 'secondary' | 'neutral';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  type?: 'button' | 'submit';
  startIcon?: IconName;
  endIcon?: IconName;
  fullWidth?: boolean;
  className?: string;
};

const sizeClasses = {
  small: 'px-3 py-1.5 text-xs',
  medium: 'px-4 py-2.5 text-sm',
  large: 'px-6 py-3 text-base',
};

export const Button = ({
  children,
  onClick,
  onBlur,
  variant = 'filled',
  color = 'primary',
  size = 'medium',
  disabled = false,
  type = 'button',
  startIcon,
  endIcon,
  fullWidth = false,
  className = '',
}: ButtonProps) => {
  const baseClasses = clsx(
    'inline-flex items-center justify-center gap-2 font-semibold uppercase tracking-wide rounded-full transition-all duration-200',
    'disabled:cursor-not-allowed disabled:opacity-40',
    sizeClasses[size],
    fullWidth && 'w-full'
  );

  const variantClasses = clsx(
    variant === 'filled' && [
      color === 'primary' && 'bg-[var(--primary-blue)] text-white hover:opacity-90',
      color === 'secondary' && 'bg-[var(--secondary-purple)] text-white hover:brightness-110',
      color === 'neutral' && 'bg-[var(--navy-dark)] text-white hover:opacity-90',
    ],
    variant === 'outlined' && [
      'border',
      color === 'primary' && 'border-[var(--primary-blue)] text-[var(--primary-blue)] hover:bg-[var(--primary-blue)]/10',
      color === 'secondary' && 'border-[var(--secondary-purple)] text-[var(--secondary-purple)] hover:bg-[var(--secondary-purple)]/10',
      color === 'neutral' && 'border-[var(--stroke)] text-[var(--gray-text)] hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]',
    ],
    variant === 'text' && [
      color === 'primary' && 'text-[var(--primary-blue)] hover:bg-[var(--primary-blue)]/10',
      color === 'secondary' && 'text-[var(--secondary-purple)] hover:bg-[var(--secondary-purple)]/10',
      color === 'neutral' && 'text-[var(--gray-text)] hover:bg-[var(--surface-hover)]',
    ]
  );

  return (
    <button
      type={type}
      onClick={onClick}
      onBlur={onBlur}
      disabled={disabled}
      className={clsx(baseClasses, variantClasses, className)}
    >
      {startIcon && <Icon name={startIcon} size={size === 'small' ? 14 : 16} />}
      {children}
      {endIcon && <Icon name={endIcon} size={size === 'small' ? 14 : 16} />}
    </button>
  );
};
