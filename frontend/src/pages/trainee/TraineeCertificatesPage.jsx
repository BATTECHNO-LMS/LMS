import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.jsx';
import { useLocale } from '../../features/locale/index.js';
import { listMyCertificates } from '../../features/training/training.service.js';
import { getApiErrorMessage } from '../../services/apiHelpers.js';

const COPY = {
  ar: {
    title: 'شهاداتي',
    description: 'الشهادات الصادرة لك بعد إكمال الدورات التدريبية.',
    emptyTitle: 'لا توجد شهادات صادرة بعد',
    emptyDescription: 'تظهر الشهادة هنا بعد إكمال متطلبات الدورة واعتماد إصدارها.',
    number: 'رقم الشهادة',
    code: 'رمز التحقق',
    issued: 'تاريخ الإصدار',
    hours: 'الساعات التدريبية',
    open: 'عرض الدورة',
    error: 'تعذر تحميل الشهادات حاليًا.',
  },
  en: {
    title: 'My certificates',
    description: 'Certificates issued to you after completing training courses.',
    emptyTitle: 'No certificates issued yet',
    emptyDescription: 'A certificate appears here once the course requirements are complete and issuance is approved.',
    number: 'Certificate number',
    code: 'Verification code',
    issued: 'Issue date',
    hours: 'Training hours',
    open: 'View course',
    error: 'Certificates could not be loaded right now.',
  },
};

export function TraineeCertificatesPage() {
  const { locale } = useLocale();
  const english = locale === 'en';
  const copy = english ? COPY.en : COPY.ar;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    listMyCertificates()
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page page--dashboard page--student">
      <AdminPageHeader title={copy.title} description={copy.description} />
      {loading ? <LoadingSpinner /> : null}
      {error ? (
        <p className="form-field__error" role="alert">
          {getApiErrorMessage(error, copy.error)}
        </p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState icon={Award} title={copy.emptyTitle} description={copy.emptyDescription} />
      ) : null}
      {items.length ? (
        <div className="student-program-grid">
          {items.map((item) => (
            <article key={item.id} className="student-program-card">
              <div className="student-program-card__header">
                <span className="student-program-card__icon" aria-hidden>
                  <Award size={22} />
                </span>
                <div className="student-program-card__info">
                  <h3 className="student-program-card__title">{item.programTitle}</h3>
                  <p className="student-program-card__subtitle">{item.cohortName}</p>
                </div>
              </div>
              <div className="student-program-card__content">
                <dl className="detail-list">
                  <div className="detail-list__row">
                    <dt>{copy.number}</dt>
                    <dd dir="ltr" style={{ overflowWrap: 'anywhere' }}>{item.certificateNumber}</dd>
                  </div>
                  <div className="detail-list__row">
                    <dt>{copy.code}</dt>
                    <dd dir="ltr" style={{ overflowWrap: 'anywhere' }}>{item.verificationCode}</dd>
                  </div>
                  <div className="detail-list__row">
                    <dt>{copy.issued}</dt>
                    <dd>
                      {item.issuedAt
                        ? new Date(item.issuedAt).toLocaleDateString(english ? 'en-GB' : 'ar')
                        : '—'}
                    </dd>
                  </div>
                  {item.hours != null ? (
                    <div className="detail-list__row">
                      <dt>{copy.hours}</dt>
                      <dd>{item.hours}</dd>
                    </div>
                  ) : null}
                </dl>
                <Link className="btn btn--outline btn--sm" to={`/trainee/courses/${item.programId}/certificate`}>
                  {copy.open}
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
