import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../../features/locale/index.js';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle.js';
import { HeroFloatingNav } from '../../../components/landing/hero/HeroFloatingNav.jsx';
import { HomeFooter } from '../../../components/landing/HomeFooter.jsx';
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
import { resolveUniversityLogo } from '../../../features/homepage/universityLogos.register.js';
import brandLogo from '../../../assets/images/eprojecto-logo.webp';
import '../../../landing-tailwind.css';
import '../../../landing-backgrounds.css';
import './training-application.css';

const DAY_IDS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const PERIOD_IDS = ['morning', 'midday', 'afternoon', 'evening', 'any'];
const CATEGORY_CODES = ['UNIVERSITY_FT', 'BTEC_IT', 'BTEC_BUSINESS'];

const STEP_DEFS = [
  { id: 'category', key: 'category' },
  { id: 'academic', key: 'academic' },
  { id: 'pathway', key: 'pathway' },
  { id: 'personal', key: 'personal' },
  { id: 'availability', key: 'availability' },
  { id: 'review', key: 'review' },
];

const FALLBACK_CONFIG = {
  categories: CATEGORY_CODES.map((code) => ({ code })),
  pathways: [],
  schools: [],
  campaigns: [],
  hours: { min: 80, max: 300, step: 10, default: 160 },
  deliveryModes: [
    { code: 'FACE_TO_FACE', nameAr: 'التدريب الوجاهي', nameEn: 'Face-to-face training' },
    { code: 'ONLINE', nameAr: 'التدريب عن بُعد', nameEn: 'Online training' },
    { code: 'HYBRID', nameAr: 'التدريب المدمج', nameEn: 'Hybrid training' },
  ],
};

/** Prefer camelCase API fields, then snake_case seeds. */
function localizedField(entity, isArabic, arKeys, enKeys) {
  if (!entity) return '';
  const pick = (keys) => keys.map((k) => entity[k]).find((v) => typeof v === 'string' && v.trim());
  const ar = pick(arKeys);
  const en = pick(enKeys);
  return (isArabic ? ar || en : en || ar) || '';
}

function localizedPathwayName(pathway, isArabic) {
  return localizedField(pathway, isArabic, ['nameAr', 'name_ar'], ['nameEn', 'name_en']);
}

function localizedPathwayDesc(pathway, isArabic) {
  return localizedField(
    pathway,
    isArabic,
    ['descriptionAr', 'description_ar'],
    ['descriptionEn', 'description_en']
  );
}

function localizedSchoolName(school, isArabic) {
  return localizedField(school, isArabic, ['name_ar', 'nameAr'], ['name_en', 'nameEn']);
}

function localizedModeName(mode, isArabic) {
  return localizedField(mode, isArabic, ['nameAr', 'name_ar'], ['nameEn', 'name_en']);
}

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function IconUni() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 10.5 12 5l9 5.5-9 5.5-9-5.5Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M6.5 12.5V17c1.8 1.4 3.7 2.1 5.5 2.1s3.7-.7 5.5-2.1v-4.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M20.2 11.2v5.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconIt() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="12" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 20h8M12 16.5V20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M8.5 9.5h3M8.5 12h7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconBiz() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 18.5h16M6.5 18.5V9.5h4v9M13.5 18.5V6.5h4v12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5 9.5 17 19 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconMode({ code }) {
  if (code === 'ONLINE') {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.7" />
        <path d="M3.8 12h16.4M12 3.8c2.4 2.6 3.6 5.4 3.6 8.2s-1.2 5.6-3.6 8.2c-2.4-2.6-3.6-5.4-3.6-8.2s1.2-5.6 3.6-8.2Z" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }
  if (code === 'HYBRID') {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.5" y="5" width="8" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
        <rect x="12.5" y="8" width="8" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 18.5h15M7 18.5V8.5h10v10M9.5 8.5V6.5h5v2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function pathwayIcon(pathway) {
  const hay = `${pathway?.nameEn || ''} ${pathway?.name_en || ''} ${pathway?.nameAr || ''} ${pathway?.name_ar || ''} ${pathway?.code || ''}`.toLowerCase();
  if (/cyber|أمن|امن/.test(hay)) return <IconIt />;
  if (/ai|artificial|ذكاء/.test(hay)) return <IconIt />;
  if (/data|تحليل|analytics|bi/.test(hay)) return <IconBiz />;
  if (/market|تسويق|manage|إدارة|business|أعمال/.test(hay)) return <IconBiz />;
  if (/web|تطوير|software|برمجة/.test(hay)) return <IconIt />;
  return <IconUni />;
}

function CategoryArt({ category }) {
  const tone =
    category === 'BTEC_IT' ? '#7db7ff' : category === 'BTEC_BUSINESS' ? '#e2c27a' : '#c9a227';
  return (
    <svg viewBox="0 0 320 180" role="img" aria-hidden="true">
      <rect x="18" y="28" width="120" height="124" rx="16" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" />
      <rect x="46" y="52" width="64" height="10" rx="5" fill={tone} opacity="0.85" />
      <rect x="46" y="74" width="48" height="8" rx="4" fill="rgba(255,255,255,0.35)" />
      <rect x="46" y="92" width="56" height="8" rx="4" fill="rgba(255,255,255,0.22)" />
      <circle cx="230" cy="78" r="46" fill="rgba(201,162,39,0.12)" stroke={tone} strokeWidth="1.5" />
      <path d="M204 90c10-22 28-34 48-36" stroke="rgba(255,255,255,0.45)" strokeWidth="2" fill="none" />
      <path d="M170 132h120" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
      <rect x="178" y="118" width="28" height="28" rx="6" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" />
      <rect x="216" y="108" width="28" height="38" rx="6" fill="rgba(255,255,255,0.1)" stroke={tone} />
      <rect x="254" y="124" width="28" height="22" rx="6" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" />
    </svg>
  );
}

function categoryIcon(code) {
  if (code === 'BTEC_IT') return <IconIt />;
  if (code === 'BTEC_BUSINESS') return <IconBiz />;
  return <IconUni />;
}

export function TrainingApplicationPage() {
  const { t, i18n } = useTranslation('landing');
  const { isArabic, dir } = useLocale();
  const [params] = useSearchParams();
  const titleId = useId();
  const errorRef = useRef(null);
  const stepTitleRef = useRef(null);
  useDocumentTitle(t('admission.applyTitle'));

  const [config, setConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [pathwayQuery, setPathwayQuery] = useState('');
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const [maxReached, setMaxReached] = useState(0);

  const [form, setForm] = useState({
    category: params.get('category') || '',
    campaignId: '',
    pathwayId: '',
    universityCode: '',
    facultyCode: '',
    majorCode: '',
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
    availability: Object.fromEntries(DAY_IDS.map((id) => [id, []])),
    guardianName: '',
    guardianPhone: '',
    consentRequired: false,
    consentAccepted: false,
  });

  useEffect(() => {
    let cancelled = false;
    setConfigLoading(true);
    fetchAdmissionConfig(params.get('category') || undefined)
      .then((data) => {
        if (cancelled) return;
        setConfig(data);
        const firstCampaign = data?.campaigns?.[0];
        setForm((f) => ({
          ...f,
          campaignId: firstCampaign?.id || '',
          category: f.category || data?.preselectCategory || '',
        }));
      })
      .catch(() => {
        if (!cancelled) setConfig(FALLBACK_CONFIG);
      })
      .finally(() => {
        if (!cancelled) setConfigLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params]);

  function categoryTitle(code, fallback = '') {
    if (!code) return fallback;
    const translated = t(`admission.categories.${code}.name`, { defaultValue: '' });
    if (translated) return translated;
    const fromApi = (config?.categories || FALLBACK_CONFIG.categories).find((c) => c.code === code);
    return localizedField(fromApi, isArabic, ['nameAr', 'name_ar'], ['nameEn', 'name_en']) || fallback || code;
  }

  function categoryDesc(code) {
    return t(`admission.categories.${code}.desc`, { defaultValue: '' });
  }

  function categoryPoints(code) {
    const points = t(`admission.categories.${code}.points`, { returnObjects: true, defaultValue: [] });
    return Array.isArray(points) ? points : [];
  }

  function statusLabel(status) {
    if (!status) return t('admission.statuses.SUBMITTED');
    return t(`admission.statuses.${status}`, { defaultValue: status });
  }

  function dayLabel(id) {
    return t(`admission.days.${id}`);
  }

  function periodLabel(id) {
    return t(`admission.periods.${id}`);
  }

  function emptyDash() {
    return t('admission.emptyValue');
  }

  useEffect(() => {
    setMaxReached((prev) => Math.max(prev, step));
  }, [step]);

  useEffect(() => {
    if (error) errorRef.current?.focus?.();
  }, [error]);

  useEffect(() => {
    stepTitleRef.current?.focus?.();
  }, [step]);

  // Refresh validation copy when language changes without resetting the form.
  useEffect(() => {
    setError((prev) => {
      if (!prev) return null;
      return validateStep(step);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-localize existing errors
  }, [i18n.language]);

  const universityOptions = useMemo(
    () => [
      ...JORDAN_UNIVERSITIES.filter((u) => u.active).map((u) => ({
        value: u.code,
        label: isArabic ? u.nameAr : u.nameEn || u.nameAr,
        keywords: [u.nameAr, u.nameEn, ...(u.aliases || [])].filter(Boolean).join(' '),
        logo: resolveUniversityLogo({ nameAr: u.nameAr, nameEn: u.nameEn, code: u.code }),
      })),
      {
        value: OTHER_UNIVERSITY,
        label: t('admission.otherUniversity'),
      },
    ],
    [isArabic, t]
  );

  const facultyOptions = useMemo(
    () =>
      getActiveFaculties().map((f) => ({
        value: f.code,
        label: isArabic ? f.labelAr : f.labelEn,
        keywords: `${f.labelAr || ''} ${f.labelEn || ''}`,
      })),
    [isArabic]
  );

  const majorOptions = useMemo(
    () =>
      getMajorsForFaculty(form.facultyCode || 'OTHER').map((m) => ({
        value: m.code,
        label: isArabic ? m.labelAr : m.labelEn,
        keywords: `${m.labelAr || ''} ${m.labelEn || ''}`,
      })),
    [form.facultyCode, isArabic]
  );

  const pathways = useMemo(() => {
    const list = config?.pathways || [];
    const filtered = !form.category
      ? list
      : list.filter((p) => !p.categories?.length || p.categories.includes(form.category));
    const q = pathwayQuery.trim().toLowerCase();
    if (!q) return filtered;
    return filtered.filter((p) => {
      const hay = `${p.nameAr || ''} ${p.name_ar || ''} ${p.nameEn || ''} ${p.name_en || ''} ${p.code || ''} ${(p.skills || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [config, form.category, pathwayQuery]);

  const deliveryModes = config?.deliveryModes || FALLBACK_CONFIG.deliveryModes;
  const categories = config?.categories?.length ? config.categories : FALLBACK_CONFIG.categories;
  const activeCategory = form.category || 'UNIVERSITY_FT';
  const activePoints = categoryPoints(activeCategory);
  const progressPct = Math.round(((Math.min(step, STEP_DEFS.length - 1) + 1) / STEP_DEFS.length) * 100);
  const selectedPathway = (config?.pathways || []).find((p) => p.id === form.pathwayId);

  const displayUniversity = useMemo(() => {
    if (!form.universityCode) return '';
    return universityOptions.find((o) => o.value === form.universityCode)?.label || form.universityCode;
  }, [form.universityCode, universityOptions]);

  const displayFaculty = useMemo(() => {
    if (!form.facultyCode) return '';
    return facultyOptions.find((o) => o.value === form.facultyCode)?.label || form.facultyCode;
  }, [form.facultyCode, facultyOptions]);

  const displayMajor = useMemo(() => {
    if (!form.majorCode) return '';
    return majorOptions.find((o) => o.value === form.majorCode)?.label || form.majorCode;
  }, [form.majorCode, majorOptions]);

  const displaySchool = useMemo(() => {
    if (form.schoolId) {
      const school = (config?.schools || []).find((s) => s.id === form.schoolId);
      return localizedSchoolName(school, isArabic) || form.schoolLabelSuggested || form.schoolId;
    }
    return form.schoolLabelSuggested || '';
  }, [form.schoolId, form.schoolLabelSuggested, config, isArabic]);

  function stableUniversityLabel() {
    const uni = JORDAN_UNIVERSITIES.find((u) => u.code === form.universityCode);
    if (uni) return uni.nameAr || uni.nameEn || form.universityCode;
    return form.universityCode || null;
  }

  function stableFacultyLabel() {
    const fac = getActiveFaculties().find((f) => f.code === form.facultyCode);
    return fac ? fac.labelAr || fac.labelEn : form.facultyCode || null;
  }

  function stableMajorLabel() {
    const maj = getMajorsForFaculty(form.facultyCode || 'OTHER').find((m) => m.code === form.majorCode);
    return maj ? maj.labelAr || maj.labelEn : form.majorCode || null;
  }
  const selectedSlots = Object.values(form.availability).reduce(
    (n, arr) => n + (Array.isArray(arr) ? arr.length : 0),
    0
  );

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

  const openCampaign = (config?.campaigns || []).find(
    (c) => !form.category || (c.categories || []).includes(form.category)
  );

  function validateStep(targetStep = step) {
    if (targetStep === 0 && !form.category) return t('admission.errCategory');
    if (targetStep === 0 && !openCampaign) return t('admission.noCampaign');
    if (targetStep === 1) {
      if (form.category === 'UNIVERSITY_FT' && (!form.universityCode || !form.facultyCode || !form.majorCode)) {
        return t('admission.errAcademic');
      }
      if (
        (form.category === 'BTEC_IT' || form.category === 'BTEC_BUSINESS') &&
        !form.schoolId &&
        !form.schoolLabelSuggested
      ) {
        return t('admission.errSchool');
      }
    }
    if (targetStep === 2 && !form.pathwayId && (config?.pathways || []).length) {
      return t('admission.errPathway');
    }
    if (targetStep === 3 && (!form.fullNameAr || !form.email || !form.phone)) {
      return t('admission.errPersonal');
    }
    if (targetStep === 4) {
      const any = Object.values(form.availability).some((v) => Array.isArray(v) && v.length);
      if (!any) return t('admission.errAvailability');
    }
    if (targetStep === 5 && form.consentRequired && !form.consentAccepted) {
      return t('admission.errConsent');
    }
    return null;
  }

  function goToStep(next) {
    if (next < 0 || next > STEP_DEFS.length - 1) return;
    if (next > step) {
      for (let i = step; i < next; i += 1) {
        const err = validateStep(i);
        if (err) {
          setError(err);
          return;
        }
      }
    }
    if (next > maxReached + 1) return;
    setError(null);
    setStep(next);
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
          campaignId: openCampaign?.id,
          category: form.category,
          pathwayId: form.pathwayId || null,
          universityLabel: stableUniversityLabel(),
          facultyLabel: stableFacultyLabel(),
          majorLabel: stableMajorLabel(),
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
          setError(t('admission.noCampaign'));
          return;
        }
        const data = await submitTrainingApplication(payload);
        setResult(data);
        setStep(6);
      } catch (e) {
        const code = e?.response?.data?.code || e?.response?.data?.error?.code;
        const status = e?.response?.status;
        if (code === 'ADMISSION_DUPLICATE') setError(t('admission.duplicate'));
        else if (code === 'ADMISSION_CAMPAIGN_CLOSED') setError(t('admission.noCampaign'));
        else if (status === 400) setError(t('admission.invalid'));
        else setError(t('admission.submitFailed'));
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setStep((s) => Math.min(s + 1, 6));
  }

  const stepKey = STEP_DEFS[Math.min(step, 5)]?.key;
  const stepTitle = stepKey ? t(`admission.steps.${stepKey}.title`) : '';
  const stepDesc = stepKey ? t(`admission.steps.${stepKey}.desc`) : '';

  return (
    <div id="battechno-landing" className="ta-page" dir={dir} lang={i18n.language}>
      <HeroFloatingNav />
      <div className="ta-stage ta-app">
        <aside className="ta-visual" aria-hidden={false}>
          <div className="ta-visual__brand">
            <img src={brandLogo} alt="EPROJECTO" width={160} height={95} decoding="async" />
          </div>
          <p className="ta-visual__eyebrow">{t('admission.visual.eyebrow')}</p>
          <h1 className="ta-visual__title">{t('admission.visual.headline')}</h1>
          <p className="ta-visual__desc">{t('admission.visual.description')}</p>
          <div className="ta-visual__stage">
            <span className="ta-visual__stage-dot" />
            {step >= 6
              ? t('admission.visual.done')
              : `${t('admission.step')} ${Math.min(step + 1, 6)} / 6 — ${stepTitle}`}
          </div>
          <div className="ta-visual__art">
            <CategoryArt category={activeCategory} />
          </div>
          <ul className="ta-visual__points">
            {activePoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </aside>

        <section className="ta-workspace" aria-labelledby={titleId}>
          {step < 6 ? (
            <div className="ta-workspace__head">
              <div className="ta-progress" aria-label={t('admission.progress')}>
                <div className="ta-progress__meta">
                  <p className="ta-progress__label">{t('admission.progressLabel')}</p>
                  <p className="ta-progress__pct" dir="ltr">
                    {progressPct}%
                  </p>
                </div>
                <div className="ta-progress__track">
                  <div className="ta-progress__fill" style={{ width: `${progressPct}%` }} />
                </div>
                <ol className="ta-progress__steps">
                  {STEP_DEFS.map((s, index) => {
                    const reached = Math.max(maxReached, step);
                    const clickable = index <= reached;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          className={`ta-progress__step${index === step ? ' is-current' : ''}${
                            index < step ? ' is-done' : ''
                          }${clickable ? ' is-clickable' : ''}`}
                          onClick={() => (clickable ? goToStep(index) : null)}
                          disabled={!clickable}
                          aria-current={index === step ? 'step' : undefined}
                        >
                          <span className="ta-progress__node">{index < step ? '✓' : index + 1}</span>
                          <span className="ta-progress__caption">{t(`admission.steps.${s.key}.short`)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          ) : null}

          <div className="ta-workspace__body">
            {step < 6 ? (
              <>
                <h2 id={titleId} className="ta-step-title" tabIndex={-1} ref={stepTitleRef}>
                  {stepTitle}
                </h2>
                <p className="ta-step-desc">{stepDesc}</p>
              </>
            ) : null}

            {error ? (
              <div className="ta-alert" role="alert" tabIndex={-1} ref={errorRef}>
                {error}
              </div>
            ) : null}

            {configLoading && step === 0 ? (
              <div className="ta-step-panel ta-loading" role="status" aria-live="polite">
                <p className="ta-step-title" style={{ fontSize: '1.05rem' }}>
                  {t('admission.loading')}
                </p>
                <p className="ta-step-desc">{t('admission.loadingConfig')}</p>
              </div>
            ) : null}

            {step === 0 && !configLoading && (
              <div className="ta-step-panel">
                {!(config?.campaigns || []).length && !error ? (
                  <div className="ta-alert" role="status">{t('admission.noCampaign')}</div>
                ) : null}
                <div className="ta-select-grid ta-select-grid--cats" role="radiogroup" aria-label={stepTitle}>
                  {categories.map((c) => {
                    const selected = form.category === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`ta-select-card${selected ? ' is-selected' : ''}`}
                        onClick={() => patch({ category: c.code, pathwayId: '' })}
                      >
                        <span className="ta-select-card__check" aria-hidden />
                        <span className="ta-select-card__icon">{categoryIcon(c.code)}</span>
                        <p className="ta-select-card__title">
                          {categoryTitle(c.code, localizedField(c, isArabic, ['nameAr', 'name_ar'], ['nameEn', 'name_en']))}
                        </p>
                        <p className="ta-select-card__desc">{categoryDesc(c.code)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && form.category === 'UNIVERSITY_FT' && (
              <div className="ta-step-panel ta-fields ta-fields--2">
                <div className="ta-field" style={{ gridColumn: '1 / -1' }}>
                  <SearchableSelect
                    id="ta-university"
                    label={t('admission.university')}
                    placeholder={t('admission.selectUniversity')}
                    searchPlaceholder={t('admission.search')}
                    emptyMessage={t('admission.noResults')}
                    options={universityOptions}
                    value={form.universityCode}
                    required
                    onChange={(v) => {
                      patch({
                        universityCode: v,
                        facultyCode: '',
                        majorCode: '',
                      });
                    }}
                  />
                </div>
                <SearchableSelect
                  id="ta-faculty"
                  label={t('admission.faculty')}
                  placeholder={t('admission.selectOption')}
                  searchPlaceholder={t('admission.search')}
                  emptyMessage={t('admission.noResults')}
                  options={facultyOptions}
                  value={form.facultyCode}
                  required
                  onChange={(v) => {
                    patch({
                      facultyCode: v,
                      majorCode: '',
                    });
                  }}
                />
                <SearchableSelect
                  id="ta-major"
                  label={t('admission.major')}
                  placeholder={t('admission.selectOption')}
                  searchPlaceholder={t('admission.search')}
                  emptyMessage={t('admission.noResults')}
                  options={majorOptions}
                  value={form.majorCode}
                  required
                  onChange={(v) => {
                    patch({ majorCode: v });
                  }}
                />
                <label className="ta-field">
                  <span>{t('admission.hours')}</span>
                  <select
                    value={form.requiredHours}
                    onChange={(e) => patch({ requiredHours: Number(e.target.value) })}
                  >
                    {HOURS_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {t('admission.hoursOption', { count: h })}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ta-field">
                  <span>{t('admission.studentNo')}</span>
                  <input
                    className="ta-ltr"
                    value={form.universityStudentNo}
                    onChange={(e) => patch({ universityStudentNo: e.target.value })}
                    autoComplete="off"
                    dir="ltr"
                  />
                </label>
              </div>
            )}

            {step === 1 && (form.category === 'BTEC_IT' || form.category === 'BTEC_BUSINESS') && (
              <div className="ta-step-panel ta-fields ta-fields--2">
                <label className="ta-field" style={{ gridColumn: '1 / -1' }}>
                  <span>
                    {t('admission.school')}
                    <span className="ta-req">*</span>
                  </span>
                  <select value={form.schoolId} onChange={(e) => patch({ schoolId: e.target.value })}>
                    <option value="">{t('admission.selectSchool')}</option>
                    {(config?.schools || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {localizedSchoolName(s, isArabic)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ta-field" style={{ gridColumn: '1 / -1' }}>
                  <span>{t('admission.suggestSchool')}</span>
                  <input
                    value={form.schoolLabelSuggested}
                    onChange={(e) => patch({ schoolLabelSuggested: e.target.value })}
                  />
                </label>
                <label className="ta-field">
                  <span>{t('admission.grade')}</span>
                  <input value={form.btecGrade} onChange={(e) => patch({ btecGrade: e.target.value })} />
                </label>
                <label className="ta-check" style={{ gridColumn: '1 / -1' }}>
                  <input
                    type="checkbox"
                    checked={form.consentRequired}
                    onChange={(e) => patch({ consentRequired: e.target.checked, consentAccepted: false })}
                  />
                  <span>{t('admission.mayNeedConsent')}</span>
                </label>
              </div>
            )}

            {step === 2 && (
              <div className="ta-step-panel">
                {(config?.pathways || []).length > 6 ? (
                  <div className="ta-pathway-toolbar">
                    <input
                      type="search"
                      value={pathwayQuery}
                      onChange={(e) => setPathwayQuery(e.target.value)}
                      placeholder={t('admission.searchPathway')}
                      aria-label={t('admission.searchPathway')}
                    />
                  </div>
                ) : null}

                <div className="ta-select-grid ta-select-grid--pathways" role="radiogroup" aria-label={stepTitle}>
                  {pathways.map((p) => {
                    const selected = form.pathwayId === p.id;
                    const desc = localizedPathwayDesc(p, isArabic);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`ta-select-card${selected ? ' is-selected' : ''}`}
                        onClick={() => patch({ pathwayId: p.id })}
                      >
                        <span className="ta-select-card__check" aria-hidden />
                        <span className="ta-select-card__icon">{pathwayIcon(p)}</span>
                        <p className="ta-select-card__title">{localizedPathwayName(p, isArabic)}</p>
                        <p className="ta-select-card__desc">{desc || t('admission.pathwayHint')}</p>
                        {Array.isArray(p.skills) && p.skills.length ? (
                          <div className="ta-select-card__tags">
                            {p.skills.slice(0, 3).map((skill) => (
                              <span key={skill} className="ta-pill">
                                {skill}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {!pathways.length ? <p className="ta-empty">{t('admission.noPathways')}</p> : null}

                <h3 className="ta-step-title" style={{ fontSize: '1.05rem', marginTop: '1.35rem' }}>
                  {t('admission.deliveryTitle')}
                </h3>
                <p className="ta-step-desc">{t('admission.deliveryHint')}</p>
                <div
                  className="ta-select-grid ta-select-grid--modes"
                  role="radiogroup"
                  aria-label={t('admission.delivery')}
                  style={{ marginTop: '0.85rem' }}
                >
                  {deliveryModes.map((m) => {
                    const selected = form.deliveryMode === m.code;
                    return (
                      <button
                        key={m.code}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`ta-select-card${selected ? ' is-selected' : ''}`}
                        style={{ minHeight: '6.5rem' }}
                        onClick={() => patch({ deliveryMode: m.code })}
                      >
                        <span className="ta-select-card__check" aria-hidden />
                        <span className="ta-select-card__icon">
                          <IconMode code={m.code} />
                        </span>
                        <p className="ta-select-card__title">{localizedModeName(m, isArabic)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="ta-step-panel ta-fields ta-fields--2">
                <label className="ta-field">
                  <span>
                    {t('admission.nameAr')}
                    <span className="ta-req">*</span>
                  </span>
                  <input
                    value={form.fullNameAr}
                    onChange={(e) => patch({ fullNameAr: e.target.value })}
                    autoComplete="name"
                    required
                    dir="rtl"
                    lang="ar"
                  />
                </label>
                <label className="ta-field">
                  <span>{t('admission.nameEn')}</span>
                  <input
                    className="ta-ltr"
                    value={form.fullNameEn}
                    onChange={(e) => patch({ fullNameEn: e.target.value })}
                    autoComplete="nickname"
                    dir="ltr"
                    lang="en"
                  />
                </label>
                <label className="ta-field">
                  <span>
                    {t('admission.email')}
                    <span className="ta-req">*</span>
                  </span>
                  <input
                    className="ta-ltr"
                    type="email"
                    inputMode="email"
                    value={form.email}
                    onChange={(e) => patch({ email: e.target.value })}
                    autoComplete="email"
                    dir="ltr"
                    required
                  />
                </label>
                <label className="ta-field">
                  <span>
                    {t('admission.phone')}
                    <span className="ta-req">*</span>
                  </span>
                  <input
                    className="ta-ltr"
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={(e) => patch({ phone: e.target.value })}
                    autoComplete="tel"
                    dir="ltr"
                    placeholder={t('admission.phonePlaceholder')}
                    required
                  />
                  <p className="ta-hint">{t('admission.phoneHint')}</p>
                </label>
                <label className="ta-field">
                  <span>{t('admission.governorate')}</span>
                  <input
                    value={form.governorate}
                    onChange={(e) => patch({ governorate: e.target.value })}
                    autoComplete="address-level1"
                  />
                </label>
                <label className="ta-field">
                  <span>{t('admission.city')}</span>
                  <input
                    value={form.city}
                    onChange={(e) => patch({ city: e.target.value })}
                    autoComplete="address-level2"
                  />
                </label>
                {form.consentRequired ? (
                  <>
                    <label className="ta-field">
                      <span>{t('admission.guardianName')}</span>
                      <input value={form.guardianName} onChange={(e) => patch({ guardianName: e.target.value })} />
                    </label>
                    <label className="ta-field">
                      <span>{t('admission.guardianPhone')}</span>
                      <input
                        className="ta-ltr"
                        type="tel"
                        value={form.guardianPhone}
                        onChange={(e) => patch({ guardianPhone: e.target.value })}
                        dir="ltr"
                      />
                    </label>
                  </>
                ) : null}
              </div>
            )}

            {step === 4 && (
              <div className="ta-step-panel ta-avail">
                <label className="ta-field" style={{ maxWidth: '18rem' }}>
                  <span>{t('admission.preferredStart')}</span>
                  <input
                    className="ta-ltr"
                    type="date"
                    value={form.preferredStartDate}
                    onChange={(e) => patch({ preferredStartDate: e.target.value })}
                    dir="ltr"
                  />
                </label>

                <div className="ta-avail__summary" aria-live="polite">
                  {t('admission.availabilitySummary', { count: selectedSlots })}
                </div>

                <div className="ta-avail__grid" role="grid" aria-label={stepTitle}>
                  <div className="ta-avail__corner" aria-hidden />
                  {PERIOD_IDS.map((id) => (
                    <div key={id} className="ta-avail__period-head">
                      {periodLabel(id)}
                    </div>
                  ))}
                  {DAY_IDS.map((dayId) => (
                    <div key={dayId} className="ta-avail__day-row" role="row">
                      <div className="ta-avail__day-label" role="rowheader">
                        {dayLabel(dayId)}
                      </div>
                      <div className="ta-avail__slots">
                        {PERIOD_IDS.map((periodId) => {
                          const active = (form.availability[dayId] || []).includes(periodId);
                          return (
                            <button
                              key={periodId}
                              type="button"
                              role="gridcell"
                              aria-pressed={active}
                              className={`ta-chip${active ? ' is-active' : ''}`}
                              onClick={() => togglePeriod(dayId, periodId)}
                            >
                              {periodLabel(periodId)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="ta-step-panel ta-review">
                <section className="ta-review__card">
                  <div className="ta-review__head">
                    <h3>{t('admission.review.category')}</h3>
                    <button type="button" className="ta-review__edit" onClick={() => goToStep(0)}>
                      {t('admission.edit')}
                    </button>
                  </div>
                  <dl className="ta-review__rows">
                    <div className="ta-review__row">
                      <dt>{t('admission.category')}</dt>
                      <dd>{categoryTitle(form.category, form.category) || emptyDash()}</dd>
                    </div>
                  </dl>
                </section>

                <section className="ta-review__card">
                  <div className="ta-review__head">
                    <h3>{t('admission.review.academic')}</h3>
                    <button type="button" className="ta-review__edit" onClick={() => goToStep(1)}>
                      {t('admission.edit')}
                    </button>
                  </div>
                  <dl className="ta-review__rows">
                    {form.category === 'UNIVERSITY_FT' ? (
                      <>
                        <div className="ta-review__row">
                          <dt>{t('admission.university')}</dt>
                          <dd>{displayUniversity || emptyDash()}</dd>
                        </div>
                        <div className="ta-review__row">
                          <dt>{t('admission.faculty')}</dt>
                          <dd>{displayFaculty || emptyDash()}</dd>
                        </div>
                        <div className="ta-review__row">
                          <dt>{t('admission.major')}</dt>
                          <dd>{displayMajor || emptyDash()}</dd>
                        </div>
                        <div className="ta-review__row">
                          <dt>{t('admission.hours')}</dt>
                          <dd dir="ltr">{t('admission.hoursOption', { count: form.requiredHours })}</dd>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="ta-review__row">
                          <dt>{t('admission.school')}</dt>
                          <dd>{displaySchool || emptyDash()}</dd>
                        </div>
                        <div className="ta-review__row">
                          <dt>{t('admission.grade')}</dt>
                          <dd>{form.btecGrade || emptyDash()}</dd>
                        </div>
                      </>
                    )}
                  </dl>
                </section>

                <section className="ta-review__card">
                  <div className="ta-review__head">
                    <h3>{t('admission.review.pathway')}</h3>
                    <button type="button" className="ta-review__edit" onClick={() => goToStep(2)}>
                      {t('admission.edit')}
                    </button>
                  </div>
                  <dl className="ta-review__rows">
                    <div className="ta-review__row">
                      <dt>{t('admission.pathway')}</dt>
                      <dd>
                        {selectedPathway
                          ? localizedPathwayName(selectedPathway, isArabic)
                          : form.pathwayId || emptyDash()}
                      </dd>
                    </div>
                    <div className="ta-review__row">
                      <dt>{t('admission.mode')}</dt>
                      <dd>
                        {localizedModeName(
                          deliveryModes.find((m) => m.code === form.deliveryMode),
                          isArabic
                        ) || form.deliveryMode}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="ta-review__card">
                  <div className="ta-review__head">
                    <h3>{t('admission.review.contact')}</h3>
                    <button type="button" className="ta-review__edit" onClick={() => goToStep(3)}>
                      {t('admission.edit')}
                    </button>
                  </div>
                  <dl className="ta-review__rows">
                    <div className="ta-review__row">
                      <dt>{t('admission.nameAr')}</dt>
                      <dd dir="rtl" lang="ar">
                        {form.fullNameAr || emptyDash()}
                      </dd>
                    </div>
                    <div className="ta-review__row">
                      <dt>{t('admission.email')}</dt>
                      <dd className="ta-ltr" dir="ltr">
                        {form.email || emptyDash()}
                      </dd>
                    </div>
                    <div className="ta-review__row">
                      <dt>{t('admission.phone')}</dt>
                      <dd className="ta-ltr" dir="ltr">
                        {form.phone || emptyDash()}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="ta-review__card">
                  <div className="ta-review__head">
                    <h3>{t('admission.review.availability')}</h3>
                    <button type="button" className="ta-review__edit" onClick={() => goToStep(4)}>
                      {t('admission.edit')}
                    </button>
                  </div>
                  <dl className="ta-review__rows">
                    <div className="ta-review__row">
                      <dt>{t('admission.preferredStart')}</dt>
                      <dd className="ta-ltr" dir="ltr">
                        {form.preferredStartDate || emptyDash()}
                      </dd>
                    </div>
                    <div className="ta-review__row">
                      <dt>{t('admission.slots')}</dt>
                      <dd dir="ltr">{selectedSlots}</dd>
                    </div>
                  </dl>
                </section>

                <label className="ta-check">
                  <input
                    type="checkbox"
                    checked={form.consentAccepted}
                    onChange={(e) => patch({ consentAccepted: e.target.checked })}
                  />
                  <span>{t('admission.privacyConsent')}</span>
                </label>
                <p className="ta-review__notice">{t('admission.noGuarantee')}</p>
              </div>
            )}

            {step === 6 && result && (
              <div className="ta-success ta-step-panel">
                <div className="ta-success__mark">
                  <IconCheck />
                </div>
                <h2 id={titleId} tabIndex={-1} ref={stepTitleRef}>
                  {t('admission.successTitle')}
                </h2>
                <div className="ta-success__ref">
                  <span>{t('admission.reference')}</span>
                  <code className="ta-ltr" dir="ltr">
                    {result.application?.referenceCode}
                  </code>
                </div>
                <p className="ta-step-desc" style={{ marginInline: 'auto', textAlign: 'center' }}>
                  {t('admission.statusLabel')}: <strong>{statusLabel(result.application?.status || 'SUBMITTED')}</strong>
                  {selectedPathway ? (
                    <>
                      {' · '}
                      {localizedPathwayName(selectedPathway, isArabic)}
                    </>
                  ) : null}
                </p>
                <ul className="ta-success__next">
                  <li>{t('admission.next.review')}</li>
                  <li>{t('admission.next.contact')}</li>
                  <li>{t('admission.next.noSeat')}</li>
                </ul>
                {result.trackingToken ? (
                  <p className="ta-hint" style={{ marginTop: '1rem', textAlign: 'center' }}>
                    {t('admission.keepToken')}
                  </p>
                ) : null}
                <div className="ta-success__actions">
                  <Link to="/" className="ta-btn ta-btn--primary">
                    {t('header.navHome')}
                  </Link>
                </div>
              </div>
            )}
          </div>

          {step < 6 ? (
            <div className="ta-workspace__actions">
              <button
                type="button"
                className="ta-btn ta-btn--ghost"
                disabled={step === 0 || submitting}
                onClick={() => {
                  setError(null);
                  setStep((s) => Math.max(0, s - 1));
                }}
              >
                {t('admission.back')}
              </button>
              <button type="button" className="ta-btn ta-btn--primary" disabled={submitting} onClick={onContinue}>
                {step === 5
                  ? submitting
                    ? t('admission.submitting')
                    : t('admission.submit')
                  : t('admission.continue')}
              </button>
            </div>
          ) : null}
        </section>
      </div>
      <HomeFooter />
    </div>
  );
}
