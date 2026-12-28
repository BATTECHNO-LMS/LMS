import { useEffect } from 'react';

export function CourseDrawer({ open, title, onClose, children, footer, closeLabel = 'إغلاق', error = '' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div className="ccm-drawer-backdrop" onClick={onClose} />
      <aside className="ccm-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="ccm-toolbar" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{title}</h2>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose} aria-label={closeLabel}>
            {closeLabel}
          </button>
        </div>
        {error ? <p className="ccm-error" role="alert">{error}</p> : null}
        {children}
        {footer ? <div className="ccm-toolbar" style={{ marginTop: '0.85rem' }}>{footer}</div> : null}
      </aside>
    </>
  );
}
