'use client';
/** Binding: docs/ui/patterns-admin-editorial.md. Stable IDs, canonical names, one lookup API. */
import { useEffect, useId, useState } from 'react';
import { useAdminAuth } from '../../admin/auth/AdminAuthProvider';

export type EditorialRecordOption = {
  id: string;
  display_name: string;
  kind?: string;
  place?: string | null;
  published?: boolean;
};

export function AdminRecordPicker({
  label,
  value,
  onSelect,
  disabled = false,
  placeholder = 'Search record by name or ID',
}: {
  label: string;
  value?: EditorialRecordOption | undefined;
  onSelect: (record: EditorialRecordOption) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const listId = useId();
  const { getIdToken } = useAdminAuth();
  const [query, setQuery] = useState(value?.display_name ?? '');
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<EditorialRecordOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (value?.display_name && !open) {
      setQuery(value.display_name);
    }
  }, [value?.display_name, open]);

  useEffect(() => {
    const search = query.trim();
    if (!open || search.length < 2 || disabled) {
      setOptions([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const token = await getIdToken();
          if (!token) throw new Error('Sign in again to find records. Your edits remain here.');
          const response = await fetch(
            `/admin/api/editorial/entities?q=${encodeURIComponent(search)}`,
            { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal },
          );
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.error ?? 'Records could not be loaded. Try another search.');
          }
          if (!controller.signal.aborted) {
            setOptions(Array.isArray(data.items) ? data.items : []);
          }
        } catch (failure) {
          if (!controller.signal.aborted) {
            setError(failure instanceof Error ? failure.message : 'Records could not be loaded.');
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, disabled, getIdToken]);

  return (
    <div className="ds-adm-field">
      <label className="ds-adm-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="ds-adm-combo">
        <input
          id={id}
          type="search"
          className="ds-adm-input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          disabled={disabled}
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setTimeout(() => setOpen(false), 160);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
        {open && (
          <ul id={listId} role="listbox" className="ds-adm-combo__list">
            {loading ? (
              <li className="ds-adm-combo__option" aria-disabled="true">
                Searching records…
              </li>
            ) : error ? (
              <li className="ds-adm-combo__option" role="alert">
                {error}
              </li>
            ) : query.trim().length < 2 ? (
              <li className="ds-adm-combo__option" aria-disabled="true">
                Type at least two characters to search
              </li>
            ) : options.length === 0 ? (
              <li className="ds-adm-combo__option" aria-disabled="true">
                No matching records
              </li>
            ) : (
              options.map((record) => (
                <li key={record.id} role="option" aria-selected={value?.id === record.id}>
                  <button
                    type="button"
                    className="ds-adm-combo__option"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      onSelect(record);
                      setQuery(record.display_name);
                      setOpen(false);
                    }}
                  >
                    <span>
                      <strong>{record.display_name}</strong>
                      {record.place ? ` · ${record.place}` : ''}
                    </span>
                    <span className="ds-adm-field__hint">{record.id}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {error && !open ? (
        <p className="ds-adm-alert ds-adm-alert--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
