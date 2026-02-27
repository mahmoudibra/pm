import clsx from 'clsx';

type TextareaProps = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
};

export const Textarea = ({
  value,
  onChange,
  onBlur,
  placeholder,
  rows = 4,
  required = false,
  disabled = false,
  fullWidth = true,
  className = '',
}: TextareaProps) => {
  return (
    <textarea
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      placeholder={placeholder}
      rows={rows}
      required={required}
      disabled={disabled}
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
