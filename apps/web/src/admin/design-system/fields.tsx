'use client';
import React, { useId } from 'react';

void React;

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

const UNSTYLED_BUTTON_CLASS = /\b(acq-sheet-backdrop|story-review__row-title)\b/;

export function TextField({
  label,
  value,
  onChange,
  disabled = false,
  caption,
  type = 'text',
  name,
  min,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  caption?: string;
  type?: string;
  name?: string;
  min?: number;
}) {
  const id = useId();
  const captionId = caption ? `${id}-caption` : undefined;
  return (
    <div className="ds-adm-field">
      <label className="ds-adm-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        className="ds-adm-input"
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled}
        aria-describedby={captionId}
        {...(name === undefined ? {} : { name })}
        {...(min === undefined ? {} : { min })}
      />
      {caption ? (
        <p className="ds-adm-field__hint" id={captionId}>
          {caption}
        </p>
      ) : null}
    </div>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  disabled = false,
  caption,
  rows = 4,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  caption?: string;
  rows?: number;
}) {
  const id = useId();
  const captionId = caption ? `${id}-caption` : undefined;
  return (
    <div className="ds-adm-field">
      <label className="ds-adm-field__label" htmlFor={id}>
        {label}
      </label>
      <textarea
        className="ds-adm-textarea"
        id={id}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled}
        rows={rows}
        aria-describedby={captionId}
      />
      {caption ? (
        <p className="ds-adm-field__hint" id={captionId}>
          {caption}
        </p>
      ) : null}
    </div>
  );
}

export function ChoiceField({
  label,
  value,
  options,
  onChange,
  disabled = false,
  caption,
  searchable = true,
}: {
  label: string;
  value: string;
  options: { id: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  caption?: string;
  searchable?: boolean;
}) {
  void searchable;
  const id = useId();
  const captionId = caption ? `${id}-caption` : undefined;
  const hasMatch = options.some((option) => option.id === value);
  return (
    <div className="ds-adm-field">
      <label className="ds-adm-field__label" htmlFor={id}>
        {label}
      </label>
      <select
        className="ds-adm-select"
        id={id}
        aria-label={label}
        aria-describedby={captionId}
        value={hasMatch ? value : ''}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled}
      >
        {!hasMatch ? (
          <option value="" disabled>
            Choose an option
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.id} value={option.id} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {caption ? (
        <p className="ds-adm-field__hint" id={captionId}>
          {caption}
        </p>
      ) : null}
    </div>
  );
}

/** Native form controls styled with flat-matte admin tokens for FormData server actions. */
export function FormInput({
  className,
  ref,
  type,
  ...props
}: Omit<React.ComponentPropsWithRef<'input'>, 'size'>) {
  if (type === 'hidden' || type === 'file') {
    return <input ref={ref} type={type} className={className} {...props} />;
  }
  if (type === 'checkbox') {
    return (
      <input
        ref={ref}
        type="checkbox"
        className={cx('ds-adm-inline-check', className)}
        {...props}
      />
    );
  }
  return (
    <input ref={ref} type={type ?? 'text'} className={cx('ds-adm-input', className)} {...props} />
  );
}

export function FormTextarea({
  className,
  ref,
  rows = 4,
  ...props
}: React.ComponentPropsWithRef<'textarea'>) {
  return <textarea ref={ref} rows={rows} className={cx('ds-adm-textarea', className)} {...props} />;
}

export function FormButton({
  className,
  kind,
  type = 'submit',
  ref,
  ...props
}: React.ComponentPropsWithRef<'button'> & {
  kind?: 'primary' | 'secondary' | 'tertiary';
}) {
  if (className && UNSTYLED_BUTTON_CLASS.test(className)) {
    return <button ref={ref} type={type} className={className} {...props} />;
  }
  const variantClass =
    kind === 'primary' || (!kind && className?.includes('--primary'))
      ? 'ds-adm-btn--primary'
      : kind === 'tertiary' || (!kind && className?.includes('--ghost'))
        ? 'ds-adm-btn--ghost'
        : 'ds-adm-btn--secondary';
  return (
    <button
      ref={ref}
      type={type}
      className={cx('ds-adm-btn', variantClass, className)}
      {...props}
    />
  );
}

export function FormSelect({
  value,
  defaultValue,
  onValueChange,
  onChange,
  children,
  className,
  ref,
  ...props
}: Omit<React.ComponentPropsWithRef<'select'>, 'value' | 'defaultValue'> & {
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (value: string) => void;
}) {
  const controlledProps =
    value !== undefined
      ? { value: String(value) }
      : defaultValue !== undefined
        ? { defaultValue: String(defaultValue) }
        : {};
  return (
    <select
      ref={ref}
      className={cx('ds-adm-select', className)}
      {...controlledProps}
      {...props}
      onChange={(event) => {
        onChange?.(event);
        onValueChange?.(event.currentTarget.value);
      }}
    >
      {children}
    </select>
  );
}
