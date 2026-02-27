import clsx from 'clsx';

type TextareaProps = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  fullWidth?: boolean;
  className?: string;
};

export const Textarea = ({
  value,
  onChange,
  onBlur,
  onKeyDown,
  placeholder,
  rows = 4,
  required = false,
  disabled = false,
  autoFocus = false,
  fullWidth = true,
  className = '',
}: TextareaProps) => {
  return (
    <textarea
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      rows={rows}
      required={required}
      disabled={disabled}
      autoFocus={autoFocus}
      className={clsx(
        'resize-none rounded-xl border border-[var(--stroke)] bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--navy-dark)] outline-none transition-all duration-200',
        'focus:border-[var(--primary-blue)] focus:ring-2 focus:ring-[var(--primary-blue)]/20',
        'disabled:bg-[var(--surface)] disabled:text-[var(--text-disabled)] disabled:cursor-not-allowed',
        'placeholder:text-[var(--gray-text)]',
        fullWidth && 'w-full',
        className
      )}
    />
  );
};
