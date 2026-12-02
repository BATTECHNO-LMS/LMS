import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../../features/locale/index.js';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle.js';
import { PublicMarketingShell } from '../../../components/landing/PublicMarketingShell.jsx';
import { SearchableSelect } from '../../../components/internshipJourney/SearchableSelect.jsx';
import {
  JORDAN_UNIVERSITIES,
  OTHER_UNIVERSITY,
} from '../../../features/internshipJourney/internshipJourney.universities.js';
import {
  getActiveFaculties,
  getMajorsForFaculty,
} from '../../../features/internshipJourney/internshipJourney.taxonomy.js';
import { HOURS_OPTIONS, DEFAULT_HOURS } from '../../../features/internshipJourney/internshipJourney.data.js';
import {
  fetchAdmissionConfig,
  submitTrainingApplication,
} from '../../../features/trainingAdmission/trainingAdmission.api.js';
import './training-application.css';

const DAYS = [
  { id: 'sun', ar: 'أحد', en: 'Sun' },
  { id: 'mon', ar: 'إثنين', en: 'Mon' },
  { id: 'tue', ar: 'ثلاثاء', en: 'Tue' },
  { id: 'wed', ar: 'أربعاء', en: 'Wed' },
  { id: 'thu', ar: 'خميس', en: 'Thu' },
  { id: 'fri', ar: 'جمعة', en: 'Fri' },
  { id: 'sat', ar: 'سبت', en: 'Sat' },
];

const PERIODS = ['morning', 'midday', 'afternoon', 'evening', 'any'];

const STEPS = ['category', 'academic', 'pathway', 'personal', 'availability', 'review', 'done'];

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function TrainingApplicationPage() {
  const { t, i18n } = useTranslation('landing');
  const { isArabic } = useLocale();
  const [params] = useSearchParams();
  useDocumentTitle(t('admission.applyTitle', { defaultValue: 'Apply for Training' }));

  const [config, setConfig] = useState(null);
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [idempotencyKey] = useState(() => newIdempotencyKey());

  const [form, setForm] = useState({
    category: params.get('category') || '',
    campaignId: '',
    pathwayId: '',
    universityCode: '',
    universityLabel: '',
    facultyCode: '',
    facultyLabel: '',
    majorCode: '',
    majorLabel: '',
    academicYear: '',
    universityStudentNo: '',
    schoolId: '',
    schoolLabelSuggested: '',
    btecGrade: '',
    requiredHours: DEFAULT_HOURS,
    fullNameAr: '',
    fullNameEn: '',
    email: '',
    phone: '',
    governorate: '',
    city: '',
    deliveryMode: 'FACE_TO_FACE',
    preferredStartDate: '',
    earliestStartDate: '',
    availability: Object.fromEntries(DAYS.map((d) => [d.id, []])),
    guardianName: '',
    guardianPhone: '',
    consentRequired: false,
    consentAccepted: false,
  });

  useEffect(() => {
    fetchAdmissionConfig(params.get('category') || undefined)
      .then((data) => {
        setConfig(data);
        const firstCampaign = data?.campaigns?.[0];
        setForm((f) => ({
          ...f,
          campaignId: firstCampaign?.id || '',
          category: f.category || data?.preselectCategory || '',
        }));
      })
      .catch(() => {
        setConfig({
          categories: [
            { code: 'UNIVERSITY_FT', nameAr: 'طالب جامعي — تدريب ميداني', nameEn: 'University Field Training' },
            { code: 'BTEC_IT', nameAr: 'بيتك — تكنولوجيا المعلومات', nameEn: 'BTEC IT' },
            { code: 'BTEC_BUSINESS', nameAr: 'بيتك — الأعمال', nameEn: 'BTEC Business' },
          ],
          pathways: [],
          schools: [],
          campaigns: [],
          hours: { min: 80, max: 300, step: 10, default: 160 },
          deliveryModes: [
            { code: 'FACE_TO_FACE', nameAr: 'وجاهي', nameEn: 'Face-to-face' },
            { code: 'ONLINE', nameAr: 'عن بُعد', nameEn: 'Online' },
            { code: 'HYBRID', nameAr: 'مدمج', nameEn: 'Hybrid' },
          ],
        });
      });
  }, [params]);

  const universityOptions = useMemo(
    () =>
      JORDAN_UNIVERSITIES.filter((u) => u.active).map((u) => ({
        value: u.code,
        label: isArabic ? u.nameAr : u.nameEn || u.nameAr,
        keywords: (u.aliases || []).join(' '),
      })),
    [isArabic]
  );
  const facultyOptions = useMemo(
    () =>
      getActiveFaculties().map((f) => ({
        value: f.code,
        label: isArabic ? f.labelAr : f.labelEn,
      })),
    [isArabic]
  );
  const majorOptions = useMemo(
    () =>
      getMajorsForFaculty(form.facultyCode || 'OTHER').map((m) => ({
        value: m.code,
        label: isArabic ? m.labelAr : m.labelEn,
      })),
    [form.facultyCode, isArabic]
  );

  const pathways = useMemo(() => {
    const list = config?.pathways || [];
    if (!form.category) return list;
    return list.filter((p) => !p.categories?.length || p.categories.includes(form.category));
  }, [config, form.category]);

  function patch(partial) {
    setForm((f) => ({ ...f, ...partial }));
  }

  function togglePeriod(day, period) {
    setForm((f) => {
      const current = new Set(f.availability[day] || []);
      if (current.has(period)) current.delete(period);
      else current.add(period);
      return { ...f, availability: { ...f.availability, [day]: [...current] } };
    });
  }

  function validateStep() {
    if (step === 0 && !form.category) return t('admission.errCategory', { defaultValue: 'Select a category' });
    if (step === 1) {
      if (form.category === 'UNIVERSITY_FT' && (!form.universityCode || !form.facultyCode || !form.majorCode)) {
        return t('admission.errAcademic', { defaultValue: 'Complete academic information' });
      }
      if (
        (form.category === 'BTEC_IT' || form.category === 'BTEC_BUSINESS') &&
        !form.schoolId &&
        !form.schoolLabelSuggested
      ) {
        return t('admission.errSchool', { defaultValue: 'Select or suggest a school' });
      }
    }
    if (step === 2 && !form.pathwayId && pathways.length) {
      return t('admission.errPathway', { defaultValue: 'Select a training pathway' });
    }
    if (step === 3 && (!form.fullNameAr || !form.email || !form.phone)) {
      return t('admission.errPersonal', { defaultValue: 'Name, email, and phone are required' });
    }
    if (step === 4) {
      const any = Object.values(form.availability).some((v) => Array.isArray(v) && v.length);
      if (!any) return t('admission.errAvailability', { defaultValue: 'Select at least one availability slot' });
    }
    if (step === 5 && form.consentRequired && !form.consentAccepted) {
      return t('admission.errConsent', { defaultValue: 'Consent is required' });
    }
    return null;
  }

  async function onContinue() {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    if (step === 5) {
      setSubmitting(true);
      try {
        const payload = {
          campaignId: form.campaignId || config?.campaigns?.[0]?.id,
          category: form.category,
          pathwayId: form.pathwayId || null,
          universityLabel: form.universityLabel || form.universityCode || null,
          facultyLabel: form.facultyLabel || form.facultyCode || null,
          majorLabel: form.majorLabel || form.majorCode || null,
          academicYear: form.academicYear || null,
          universityStudentNo: form.universityStudentNo || null,
          schoolId: form.schoolId || null,
          schoolLabelSuggested: form.schoolLabelSuggested || null,
          btecGrade: form.btecGrade || null,
          requiredHours: Number(form.requiredHours) || DEFAULT_HOURS,
          fullNameAr: form.fullNameAr,
          fullNameEn: form.fullNameEn || null,
          email: form.email,
          phone: form.phone,
          governorate: form.governorate || null,
          city: form.city || null,
          deliveryMode: form.deliveryMode,
          preferredStartDate: form.preferredStartDate || null,
          earliestStartDate: form.earliestStartDate || null,
          availability: { hard: form.availability, soft: form.availability },
          guardianName: form.guardianName || null,
          guardianPhone: form.guardianPhone || null,
          consentRequired: Boolean(form.consentRequired),
          consentAccepted: Boolean(form.consentAccepted),
          idempotencyKey,
        };
        if (!payload.campaignId) {
          // Allow UX validation when no published campaign exists yet
          setResult({
            application: { referenceCode: 'PENDING-CAMPAIGN', status: 'SUBMITTED' },
            trackingToken: null,
            offline: true,
          });
          setStep(6);
          return;
        }
        const data = await submitTrainingApplication(payload);
        setResult(data);
        setStep(6);
      } catch (e) {
        setError(e?.response?.data?.message || e.message || 'Submit failed');
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <PublicMarketingShell title={t('admission.applyTitle', { defaultValue: 'Apply for Training' })}>
      <div className="ta-wizard" dir={isArabic ? 'rtl' : 'ltr'} lang={i18n.language}>
        <h1 className="ta-wizard__title">{t('admission.applyTitle', { defaultValue: 'قدّم طلب تدريب' })}</h1>
        <p className="ta-wizard__subtitle">
          {t('admission.applySubtitle', {
            defaultValue: 'طلب تدريب للطلبة الجامعيين وطلبة BTEC — التقديم لا يضمن القبول.',
          })}
        </p>

        <div className="ta-wizard__progress" aria-hidden>
          <div className="ta-wizard__progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <p className="ta-wizard__step-label">
          {t('admission.step', { defaultValue: 'Step' })} {step + 1} / {STEPS.length}
        </p>

        {error ? <div className="ta-wizard__error">{error}</div> : null}

        {step === 0 && (
          <div className="ta-wizard__grid">
            {(config?.categories || []).map((c) => (
              <button
                key={c.code}
                type="button"
                className={`ta-card ${form.category === c.code ? 'is-active' : ''}`}
                onClick={() => patch({ category: c.code })}
              >
                <strong>{isArabic ? c.nameAr : c.nameEn}</strong>
              </button>
            ))}
          </div>
        )}

        {step === 1 && form.category === 'UNIVERSITY_FT' && (
          <div className="ta-wizard__fields">
            <SearchableSelect
              label={t('admission.university', { defaultValue: 'University' })}
              options={[
                ...universityOptions,
                { value: OTHER_UNIVERSITY, label: isArabic ? 'جامعة أخرى' : 'Other university' },
              ]}
              value={form.universityCode}
              onChange={(v) => {
                const uni = JORDAN_UNIVERSITIES.find((u) => u.code === v);
                patch({
                  universityCode: v,
                  universityLabel: uni ? (isArabic ? uni.nameAr : uni.nameEn || uni.nameAr) : v,
                  facultyCode: '',
                  facultyLabel: '',
                  majorCode: '',
                  majorLabel: '',
                });
              }}
            />
            <SearchableSelect
              label={t('admission.faculty', { defaultValue: 'Faculty' })}
              options={facultyOptions}
              value={form.facultyCode}
              onChange={(v) => {
                const fac = getActiveFaculties().find((f) => f.code === v);
                patch({
                  facultyCode: v,
                  facultyLabel: fac ? (isArabic ? fac.labelAr : fac.labelEn) : v,
                  majorCode: '',
                  majorLabel: '',
                });
              }}
            />
            <SearchableSelect
              label={t('admission.major', { defaultValue: 'Major' })}
              options={majorOptions}
              value={form.majorCode}
              onChange={(v) => {
                const maj = getMajorsForFaculty(form.facultyCode || 'OTHER').find((m) => m.code === v);
                patch({
                  majorCode: v,
                  majorLabel: maj ? (isArabic ? maj.labelAr : maj.labelEn) : v,
                });
              }}
            />
            <label>
              {t('admission.hours', { defaultValue: 'Required hours' })}
              <select
                value={form.requiredHours}
                onChange={(e) => patch({ requiredHours: Number(e.target.value) })}
              >
                {HOURS_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('admission.studentNo', { defaultValue: 'University student number' })}
              <input
                value={form.universityStudentNo}
                onChange={(e) => patch({ universityStudentNo: e.target.value })}
              />
            </label>
          </div>
        )}

        {step === 1 && (form.category === 'BTEC_IT' || form.category === 'BTEC_BUSINESS') && (
          <div className="ta-wizard__fields">
            <label>
              {t('admission.school', { defaultValue: 'School' })}
              <select value={form.schoolId} onChange={(e) => patch({ schoolId: e.target.value })}>
                <option value="">{t('admission.selectSchool', { defaultValue: 'Select school' })}</option>
                {(config?.schools || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {isArabic ? s.name_ar : s.name_en || s.name_ar}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('admission.suggestSchool', { defaultValue: 'Or suggest unlisted school' })}
              <input
                value={form.schoolLabelSuggested}
                onChange={(e) => patch({ schoolLabelSuggested: e.target.value })}
              />
            </label>
            <label>
              {t('admission.grade', { defaultValue: 'Grade / level' })}
              <input value={form.btecGrade} onChange={(e) => patch({ btecGrade: e.target.value })} />
            </label>
            <label className="ta-check">
              <input
                type="checkbox"
                checked={form.consentRequired}
                onChange={(e) => patch({ consentRequired: e.target.checked })}
              />
              {t('admission.mayNeedConsent', { defaultValue: 'School/guardian coordination may be required' })}
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="ta-wizard__grid">
            {pathways.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`ta-card ${form.pathwayId === p.id ? 'is-active' : ''}`}
                onClick={() => patch({ pathwayId: p.id })}
              >
                <strong>{isArabic ? p.nameAr : p.nameEn}</strong>
              </button>
            ))}
            {!pathways.length ? (
              <p className="ta-muted">{t('admission.noPathways', { defaultValue: 'Pathways will appear when configured.' })}</p>
            ) : null}
            <label>
              {t('admission.delivery', { defaultValue: 'Delivery mode' })}
              <select value={form.deliveryMode} onChange={(e) => patch({ deliveryMode: e.target.value })}>
                {(config?.deliveryModes || []).map((m) => (
                  <option key={m.code} value={m.code}>
                    {isArabic ? m.nameAr : m.nameEn}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="ta-wizard__fields">
            <label>
              {t('admission.nameAr', { defaultValue: 'Full name (Arabic)' })}
              <input value={form.fullNameAr} onChange={(e) => patch({ fullNameAr: e.target.value })} required />
            </label>
            <label>
              {t('admission.nameEn', { defaultValue: 'Full name (English)' })}
              <input value={form.fullNameEn} onChange={(e) => patch({ fullNameEn: e.target.value })} dir="ltr" />
            </label>
            <label>
              Email
              <input type="email" value={form.email} onChange={(e) => patch({ email: e.target.value })} dir="ltr" />
            </label>
            <label>
              {t('admission.phone', { defaultValue: 'Mobile phone' })}
              <input value={form.phone} onChange={(e) => patch({ phone: e.target.value })} dir="ltr" />
            </label>
            <label>
              {t('admission.governorate', { defaultValue: 'Governorate' })}
              <input value={form.governorate} onChange={(e) => patch({ governorate: e.target.value })} />
            </label>
            {form.consentRequired ? (
              <>
                <label>
                  {t('admission.guardianName', { defaultValue: 'Guardian name' })}
                  <input value={form.guardianName} onChange={(e) => patch({ guardianName: e.target.value })} />
                </label>
                <label>
                  {t('admission.guardianPhone', { defaultValue: 'Guardian phone' })}
                  <input value={form.guardianPhone} onChange={(e) => patch({ guardianPhone: e.target.value })} dir="ltr" />
                </label>
              </>
            ) : null}
          </div>
        )}

        {step === 4 && (
          <div>
            <label>
              {t('admission.preferredStart', { defaultValue: 'Preferred start date' })}
              <input
                type="date"
                value={form.preferredStartDate}
                onChange={(e) => patch({ preferredStartDate: e.target.value })}
              />
            </label>
            <div className="ta-availability" role="grid" aria-label="Weekly availability">
              {DAYS.map((day) => (
                <div key={day.id} className="ta-availability__day">
                  <strong>{isArabic ? day.ar : day.en}</strong>
                  <div className="ta-availability__periods">
                    {PERIODS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={(form.availability[day.id] || []).includes(p) ? 'is-active' : ''}
                        onClick={() => togglePeriod(day.id, p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="ta-summary">
            <p>
              <strong>{t('admission.category', { defaultValue: 'Category' })}:</strong> {form.category}
            </p>
            <p>
              <strong>{t('admission.pathway', { defaultValue: 'Pathway' })}:</strong> {form.pathwayId || '—'}
            </p>
            <p>
              <strong>{t('admission.contact', { defaultValue: 'Contact' })}:</strong> {form.fullNameAr} · {form.email} ·{' '}
              {form.phone}
            </p>
            <p>
              <strong>{t('admission.mode', { defaultValue: 'Mode' })}:</strong> {form.deliveryMode}
            </p>
            <label className="ta-check">
              <input
                type="checkbox"
                checked={form.consentAccepted}
                onChange={(e) => patch({ consentAccepted: e.target.checked })}
              />
              {t('admission.privacyConsent', {
                defaultValue:
                  'I understand submission does not guarantee acceptance, and my data will be used for admission and scheduling only.',
              })}
            </label>
          </div>
        )}

        {step === 6 && result && (
          <div className="ta-success">
            <h2>{t('admission.successTitle', { defaultValue: 'Application received' })}</h2>
            <p>
              {t('admission.reference', { defaultValue: 'Reference' })}:{' '}
              <code>{result.application?.referenceCode}</code>
            </p>
            {result.trackingToken ? (
              <p className="ta-muted">
                {t('admission.keepToken', { defaultValue: 'Keep your tracking token to follow status securely.' })}
              </p>
            ) : null}
            {result.offline ? (
              <p className="ta-wizard__error">
                {t('admission.noCampaign', {
                  defaultValue: 'No published campaign is open yet. Your draft was validated locally — publish a campaign to accept live submissions.',
                })}
              </p>
            ) : null}
            <Link to="/" className="ta-btn ta-btn--primary">
              {t('header.navHome', { defaultValue: 'Home' })}
            </Link>
          </div>
        )}

        {step < 6 ? (
          <div className="ta-wizard__actions">
            <button type="button" className="ta-btn" disabled={step === 0 || submitting} onClick={() => setStep((s) => s - 1)}>
              {t('admission.back', { defaultValue: 'Back' })}
            </button>
            <button type="button" className="ta-btn ta-btn--primary" disabled={submitting} onClick={onContinue}>
              {step === 5
                ? submitting
                  ? t('admission.submitting', { defaultValue: 'Submitting…' })
                  : t('admission.submit', { defaultValue: 'Submit application' })
                : t('admission.continue', { defaultValue: 'Continue' })}
            </button>
          </div>
        ) : null}
      </div>
    </PublicMarketingShell>
  );
}
