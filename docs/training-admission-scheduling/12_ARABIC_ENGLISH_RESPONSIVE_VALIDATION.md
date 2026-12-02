# 12 — Arabic / English and Responsive Validation

## Internationalization

### Frontend

- Namespace: `react-i18next` **`landing`** (`TrainingApplicationPage.jsx`)
- Pattern: `t('admission.*', { defaultValue: '...' })` on every user-visible string — works before translation files are complete
- `useLocale().isArabic` switches labels for:
  - Categories, pathways, delivery modes (from API `nameAr` / `nameEn`)
  - University/faculty/major options (Arabic vs English labels from journey taxonomy)
  - School names (`name_ar` vs `name_en`)

### Document direction

Root wizard container:

```jsx
dir={isArabic ? 'rtl' : 'ltr'}
lang={i18n.language}
```

English name and email/phone fields use `dir="ltr"` where appropriate.

### Backend bilingual scheduling

Commit/preview carry `explanation_ar` and `explanation_en` on assignments. Engine templates include both languages (Arabic string is concise placeholder quality).

### Public config

Categories and delivery modes returned with `nameAr` / `nameEn`. Campaign and pathway names bilingual in DB columns `name_ar`, `name_en`.

Timezone label: **`Asia/Amman`** in config (not a display string but regional anchor).

## Content coverage matrix

| UI area | AR | EN | Notes |
|---------|----|----|-------|
| Wizard title/subtitle | ✓ defaults | ✓ defaults | |
| Step errors | ✓ | ✓ | |
| Category cards | API + defaults | API + defaults | |
| University selects | Taxonomy AR | Taxonomy EN | |
| BTEC school list | `name_ar` | `name_en` fallback | |
| Availability period buttons | Codes only (`morning`) | Same | **Gap:** period labels not translated on buttons |
| Review consent | ✓ default paragraph | ✓ | |
| Success / reference | ✓ | ✓ | |
| `PublicMarketingShell` | Shared marketing i18n | | |

### Gaps

- Availability grid shows English period codes on buttons in both locales
- Admin APIs return raw enum statuses (`SUBMITTED`) without localized labels (admin UI TBD)
- No `ar.json` key audit performed in this pass — relies on defaultValue fallbacks

## Responsive / accessibility

Styles: `training-application.css` (companion to page).

Implemented patterns in JSX:

- Progress bar with `aria-hidden` on decorative bar; step counter text exposed
- Availability grid: `role="grid"` with `aria-label="Weekly availability"`
- Primary actions: semantic `<button type="button">` for pathway/category cards
- Form labels associated with inputs on personal/academic steps

### Manual responsive validation

| Viewport | Status |
|----------|--------|
| Desktop | **Not formally tested** in this pass |
| Tablet | **Pending** |
| Mobile | **Pending** |

`ta-wizard` layout expected to stack via CSS grid/flex in companion stylesheet — verify during QA pass.

## RTL specifics

- SearchableSelect components inherit wizard `dir`
- Code/reference on success uses `<code>` with reference `EP-TR-...` LTR inside RTL page (acceptable for codes)

## SEO / public routing

`TRAINING_APPLICATION_PATH = '/training-application'` in `publicRoutes.js` — unauthenticated public route.

`useDocumentTitle` sets localized apply title.

## Validation performed in dev

- Code review of i18n hooks and `dir` switching
- No automated visual regression or Lighthouse i18n scan executed (see doc 13)