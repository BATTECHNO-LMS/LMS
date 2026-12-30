import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';

/**
 * Searchable combobox for auth/registration fields.
 * Options: { id: string, name: string, keywords?: string }
 */
export const SearchableAuthSelect = forwardRef(function SearchableAuthSelect({
  id,
  label,
  value,
  onChange,
  onBlur,
  name,
  error,
  disabled,
  options,
  loading,
  placeholder,
  loadingLabel,
  searchPlaceholder,
  emptyLabel,
  noResultsLabel,
  controlClassName = '',
}, ref) {
  const listId = useId();
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);

  const selected = options.find((item) => item.id === value) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((item) => {
      const hay = `${item.name} ${item.keywords || ''} ${item.id}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    function onDoc(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHighlight(0);
    queueMicrotask(() => searchRef.current?.focus());
  }, [open]);

  function emitChange(nextValue) {
    onChange?.({
      target: { name, value: nextValue },
      currentTarget: { name, value: nextValue },
    });
  }

  function selectOption(option) {
    emitChange(option.id);
    setOpen(false);
    onBlur?.({ target: { name, value: option.id } });
  }

  function onKeyDown(event) {
    if (disabled || loading) return;
    if (!open && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((current) => Math.min(current + 1, Math.max(filtered.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = filtered[highlight];
      if (option) selectOption(option);
    }
  }

  const triggerLabel = loading ? loadingLabel : selected ? selected.name : placeholder;

  return (
    <div className="form-field auth-search-select" ref={rootRef}>
      <label className="form-field__label" htmlFor={id}>
        {label}
      </label>
      <button
        ref={ref}
        type="button"
        id={id}
        name={name}
        className={`form-field__control auth-search-select__trigger${controlClassName ? ` ${controlClassName}` : ''}${
          error ? ' form-field__control--error' : ''
        }`}
        disabled={disabled || loading}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={Boolean(error)}
        aria-busy={Boolean(loading)}
        onClick={() => setOpen((current) => !current)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      >
        <span className={selected ? '' : 'auth-search-select__placeholder'}>{triggerLabel}</span>
        <span className="auth-search-select__chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {open ? (
        <div className="auth-search-select__panel">
          <input
            ref={searchRef}
            className="auth-search-select__search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlight(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            autoComplete="off"
          />
          <ul id={listId} className="auth-search-select__list" role="listbox" aria-label={label}>
            {filtered.length === 0 ? (
              <li className="auth-search-select__empty">{options.length ? noResultsLabel : emptyLabel}</li>
            ) : (
              filtered.map((option, index) => (
                <li key={option.id} role="option" aria-selected={option.id === value}>
                  <button
                    type="button"
                    className={`auth-search-select__option${index === highlight ? ' is-active' : ''}${
                      option.id === value ? ' is-selected' : ''
                    }`}
                    onMouseEnter={() => setHighlight(index)}
                    onClick={() => selectOption(option)}
                  >
                    {option.name}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}

      {error ? <p className="form-field__error">{error}</p> : null}
    </div>
  );
});
