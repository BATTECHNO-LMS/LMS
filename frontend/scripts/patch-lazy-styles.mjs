import fs from 'node:fs';

const path = 'src/app/router/lazyPages.js';
let s = fs.readFileSync(path, 'utf8');

function patch(name, extras) {
  const re = new RegExp(
    `export const ${name} = lazyNamed\\([\\s\\S]*?\\);`,
    'm'
  );
  const m = s.match(re);
  if (!m) return false;
  if (m[0].includes(extras)) return true;
  const replaced = m[0].replace(/\)\s*;\s*$/, `, ${extras});`);
  s = s.replace(m[0], replaced);
  return true;
}

const ftNames = [...s.matchAll(/export const (\w*FieldTraining\w*) = lazyNamed/g)].map((m) => m[1]);
const groups = [
  [[...new Set([...ftNames, 'ExternalSupervisorPortalPage'])], 'withFt'],
  [['SuperAdminAnalyticsRoute', 'ContentAnalyticsPage', 'NotificationAnalyticsPage'], 'withAnalytics'],
  [
    [
      'StudentUserGuidePage',
      'StudentUserGuideCategoryPage',
      'StudentUserGuideArticlePage',
      'StudentUserGuideSupportPage',
      'HelpArticlesPage',
      'HelpArticleFormPage',
    ],
    'withUserGuide',
  ],
  [
    [
      'AssessmentCreatePage',
      'AssessmentEditPage',
      'InstructorAssessmentCreatePage',
      'InstructorAssessmentEditPage',
    ],
    'withAssessments',
  ],
  [
    [
      'AdminLoginPage',
      'InstructorLoginPage',
      'StudentLoginPage',
      'ReviewerLoginPage',
      'InstitutionLoginPage',
      'UniversitiesLoginPage',
      'SecuritySessionsPage',
      'RegisterPage',
    ],
    'withMfa',
  ],
];

let ok = 0;
const fail = [];
for (const [names, extras] of groups) {
  for (const n of names) {
    if (patch(n, extras)) ok += 1;
    else fail.push(n);
  }
}

fs.writeFileSync(path, s);
console.log({ ok, fail, ftCount: ftNames.length });
