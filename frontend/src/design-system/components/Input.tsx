import clsx from 'clsx';

type InputProps = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: 'text' | 'password' | 'email' | 'date';
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  minLength?: number;
  maxLength?: number;
  size?: 'small' | 'medium' | 'large';
  fullWidth?: boolean;
  className?: string;
  'aria-label'?: string;
};

const sizeClasses = {
  small: 'px-3 py-2 text-xs',
  medium: 'px-4 py-3 text-sm',
  large: 'px-5 py-4 text-base',
};

export const Input = ({
  value,
  onChange,
  onBlur,
  onFocus,
  onKeyDown,
  placeholder,
  type = 'text',
  required = false,
  disabled = false,
  autoFocus = false,
  minLength,
  maxLength,
  size = 'medium',
  fullWidth = true,
  className = '',
  'aria-label': ariaLabel,
}: InputProps) => {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      autoFocus={autoFocus}
      minLength={minLength}
      maxLength={maxLength}
      aria-label={ariaLabel}
      className={clsx(
        'rounded-xl border border-[var(--stroke)] bg-white font-medium text-[var(--navy-dark)] outline-none transition-all duration-200',
        'focus:border-[var(--primary-blue)] focus:ring-2 focus:ring-[var(--primary-blue)]/20',
        'disabled:bg-[var(--surface)] disabled:text-[var(--text-disabled)] disabled:cursor-not-allowed',
        'placeholder:text-[var(--gray-text)]',
        sizeClasses[size],
        fullWidth && 'w-full',
        className
      )}
    />
  );
};
