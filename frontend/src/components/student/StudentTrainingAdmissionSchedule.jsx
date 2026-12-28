import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../features/locale/index.js';
import {
  confirmMyTrainingSchedule,
  fetchMyTrainingAdmission,
} from '../../features/trainingAdmission/trainingAdmission.api.js';

export function StudentTrainingAdmissionSchedule({ quiet = false }) {
  const { isArabic } = useLocale();
  const { t } = useTranslation('landing');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchMyTrainingAdmission()
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((err) => {
        // Endpoint may 404 before migration — keep schedule page usable.
        if (quiet || err?.response?.status === 404) setRows([]);
        else setError(err?.response?.data?.message || err.message || 'Failed to load');
      });
  }, [quiet]);

  async function confirm(id, accept) {
    setBusy(true);
    setError(null);
    try {
      await confirmMyTrainingSchedule(id, accept);
      const data = await fetchMyTrainingAdmission();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!rows.length && !error) return null;

  return (
    <section className="student-section" style={{ marginTop: '1.25rem' }}>
      <h2 className="student-section__title">
        {isArabic ? 'جدول القبول والتدريب' : 'Training admission schedule'}
      </h2>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="semester-schedule__grid">
        {rows.map((row) => {
          const group = row.assignment?.group;
          return (
            <article
              key={row.id}
              className="rounded-2xl border border-bat-border/70 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-bold text-bat-muted">{row.referenceCode}</p>
              <h3 className="mt-1 text-lg font-extrabold text-bat-ink">{row.fullNameAr}</h3>
              <p className="mt-1 text-sm text-bat-text">
                {isArabic ? 'الحالة' : 'Status'}: <strong>{t(`admission.statuses.${row.status}`, { defaultValue: row.status })}</strong>
              </p>
              {group ? (
                <p className="mt-2 text-sm text-bat-muted">
                  {isArabic ? group.name_ar : group.name_en || group.name_ar} · {group.code}
                  {group.room ? ` · ${isArabic ? group.room.name_ar : group.room.name_en || group.room.name_ar}` : ''}
                </p>
              ) : null}
              {group?.sessions?.length ? (
                <ul className="mt-2 text-sm text-bat-muted">
                  {group.sessions.map((s) => (
                    <li key={s.id}>
                      {new Date(s.starts_at).toLocaleString(isArabic ? 'ar-JO' : 'en-GB')}
                      {s.title_ar ? ` · ${isArabic ? s.title_ar : s.title_en || s.title_ar}` : ''}
                    </li>
                  ))}
                </ul>
              ) : null}
              {['SCHEDULE_PROPOSED', 'AWAITING_CONFIRMATION'].includes(row.status) ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    disabled={busy}
                    onClick={() => confirm(row.id, true)}
                  >
                    {isArabic ? 'تأكيد الجدول' : 'Confirm schedule'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    disabled={busy}
                    onClick={() => confirm(row.id, false)}
                  >
                    {isArabic ? 'طلب جدول آخر' : 'Request another'}
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
