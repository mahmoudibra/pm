import clsx from 'clsx';

type CardProps = {
  children: React.ReactNode;
  variant?: 'elevated' | 'outlined' | 'filled';
  padding?: 'none' | 'small' | 'medium' | 'large';
  className?: string;
  onClick?: () => void;
};

const paddingClasses = {
  none: '',
  small: 'p-3',
  medium: 'p-4',
  large: 'p-6',
};

export const Card = ({
  children,
  variant = 'elevated',
  padding = 'medium',
  className = '',
  onClick,
}: CardProps) => {
  return (
    <div
      onClick={onClick}
      className={clsx(
        'rounded-2xl transition-all duration-200',
        variant === 'elevated' && 'bg-white shadow-[0_12px_24px_rgba(3,33,71,0.08)]',
        variant === 'outlined' && 'bg-white border border-[var(--stroke)]',
        variant === 'filled' && 'bg-[var(--surface-strong)]',
        paddingClasses[padding],
        onClick && 'cursor-pointer hover:shadow-[0_18px_32px_rgba(3,33,71,0.12)]',
        className
      )}
    >
      {children}
    </div>
  );
};
