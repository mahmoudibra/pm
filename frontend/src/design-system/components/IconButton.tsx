import clsx from 'clsx';
import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLButtonElement>) => void;
  size?: 'small' | 'medium' | 'large';
  variant?: 'default' | 'danger';
  disabled?: boolean;
  'aria-label': string;
  className?: string;
  type?: 'button' | 'submit';
};

const sizeClasses = {
  small: 'h-8 w-8',
  medium: 'h-10 w-10',
  large: 'h-12 w-12',
};

const iconSizes = {
  small: 16,
  medium: 20,
  large: 24,
};

export const IconButton = ({
  icon,
  onClick,
  onPointerDown,
  onBlur,
  size = 'medium',
  variant = 'default',
  disabled = false,
  'aria-label': ariaLabel,
  className = '',
  type = 'button',
}: IconButtonProps) => {
  return (
    <button
      type={type}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onBlur={onBlur}
      disabled={disabled}
      aria-label={ariaLabel}
      className={clsx(
        'inline-flex items-center justify-center rounded-full transition-all duration-200',
        sizeClasses[size],
        variant === 'default' && [
          'text-[var(--text-secondary)]',
          'hover:bg-[var(--surface-hover)]',
          'active:bg-[var(--surface-active)]',
          'disabled:text-[var(--text-disabled)] disabled:cursor-not-allowed',
        ],
        variant === 'danger' && [
          'text-red-600',
          'hover:bg-red-50',
          'active:bg-red-100',
          'disabled:text-red-300 disabled:cursor-not-allowed',
        ],
        className
      )}
    >
      <Icon name={icon} size={iconSizes[size]} />
    </button>
  );
};
