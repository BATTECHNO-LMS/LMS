'use strict';

const { renderHtmlToPdf } = require('../analytics/pdfRenderer');

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function list(items, render) {
  if (!items?.length) return '<p class="muted">—</p>';
  return `<ul>${items.map((item) => `<li>${render(item)}</li>`).join('')}</ul>`;
}

function buildCareerPortfolioHtml(portfolio, { locale = 'en', sections = [] } = {}) {
  const ar = locale === 'ar';
  const selected = new Set(sections.length ? sections : ['introduction', 'verified', 'projects', 'readiness', 'links']);
  const dir = ar ? 'rtl' : 'ltr';
  const title = ar ? 'ملف الإنجاز المهني' : 'Professional career portfolio';
  const verifiedLabel = ar ? 'إنجازات موثقة من المنصة' : 'Platform-verified achievements';
  const claimLabel = ar ? 'بيانات كتبها الطالب' : 'Student-authored claims';
  const verified = portfolio.verified || {};

  return `<!DOCTYPE html>
<html lang="${ar ? 'ar' : 'en'}" dir="${dir}">
<head>
<meta charset="utf-8"/>
<title>${esc(title)}</title>
<style>
  body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #1a2744; background: #fff; margin: 0; padding: 28px; }
  h1 { margin: 0 0 8px; font-size: 22px; }
  .eyebrow { color: #4a6fa5; font-size: 12px; letter-spacing: .06em; }
  .gold { height: 3px; width: 120px; background: #c4a574; margin: 12px 0 20px; }
  .block { margin-bottom: 16px; page-break-inside: avoid; }
  .block h2 { font-size: 15px; color: #1a2744; border-bottom: 1px solid rgba(196,165,116,.45); padding-bottom: 6px; }
  .claim { color: #4a6fa5; font-size: 12px; }
  .verified { color: #1a2744; font-size: 12px; }
  ul { padding-${ar ? 'right' : 'left'}: 18px; margin: 8px 0; }
  li { margin: 6px 0; font-size: 13px; line-height: 1.45; }
  .note { font-size: 11px; color: #5a6a7a; margin-top: 18px; }
  .muted { color: #6b7280; }
</style>
</head>
<body>
  <p class="eyebrow">eprojecto · BATMAN TECHNOLOGY</p>
  <h1>${esc(title)}</h1>
  <div class="gold"></div>
  <p><strong>${esc(portfolio.student?.name || '')}</strong></p>
  ${
    selected.has('introduction')
      ? `<section class="block"><h2>${esc(claimLabel)}</h2>
          <p>${esc(portfolio.claims?.professional_introduction || '')}</p>
          <p>${esc(portfolio.claims?.academic_background || '')}</p>
          <p>${esc(portfolio.claims?.career_interests || '')}</p></section>`
      : ''
  }
  ${
    selected.has('verified')
      ? `<section class="block"><h2>${esc(verifiedLabel)}</h2>
          ${list(verified.training_programs, (item) => `${esc(item.title)} · ${esc(item.status)}`)}
          ${list(verified.passed_assignments, (item) => esc(item.title))}
          ${list(verified.competencies, (item) => `${esc(ar ? item.name_ar || item.name_en : item.name_en || item.name_ar)} · ${esc(item.level)}`)}
          ${list(verified.certificates, (item) => esc(item.certificate_no))}
        </section>`
      : ''
  }
  ${
    selected.has('projects')
      ? `<section class="block"><h2>${ar ? 'عرض المشاريع' : 'Project showcase'}</h2>
          ${list(portfolio.projects, (item) => `${esc(item.name)} — ${esc(item.individual_contribution || '')}`)}
        </section>`
      : ''
  }
  ${
    selected.has('readiness')
      ? `<section class="block"><h2>${ar ? 'أنشطة الجاهزية المهنية' : 'Professional readiness activities'}</h2>
          ${list(portfolio.readiness, (item) => `${esc(ar ? item.name_ar : item.name_en)} · ${item.complete ? (ar ? 'مكتمل بدليل معتمد' : 'Complete with approved evidence') : ar ? 'غير مكتمل' : 'Incomplete'}`)}
        </section>`
      : ''
  }
  ${
    selected.has('links')
      ? `<section class="block"><h2>${ar ? 'روابط مهنية' : 'Professional links'}</h2>
          <p>${esc(portfolio.claims?.github_url || '')}</p>
          <p>${esc(portfolio.claims?.linkedin_url || '')}</p>
          <p>${esc(portfolio.claims?.portfolio_url || '')}</p>
        </section>`
      : ''
  }
  <p class="note">${
    ar
      ? 'لا يعرض هذا المستند درجات خاصة أو ملاحظات سرية أو معرّفات وطنية. لا توجد درجة توظيف ولا ضمان عمل.'
      : 'This document omits private grades, confidential notes, and national identifiers. It is not an employability score or employment guarantee.'
  }</p>
</body>
</html>`;
}

async function generateCareerPortfolioPdf(portfolio, options = {}) {
  const html = buildCareerPortfolioHtml(portfolio, options);
  const pdfBuffer = await renderHtmlToPdf(html, {
    format: 'A4',
    printBackground: true,
    margin: { top: '18mm', bottom: '18mm', left: '14mm', right: '14mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate:
      '<div style="font-size:9px;width:100%;text-align:center;color:#6b7280;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  const safeName = String(portfolio.student?.name || 'student')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9-_ ]/g, '')
    .slice(0, 40);
  return {
    buffer: pdfBuffer,
    filename: `${options.locale === 'ar' ? 'ملف-مهني' : 'career-portfolio'}-${safeName || 'student'}.pdf`,
    html,
  };
}

module.exports = {
  buildCareerPortfolioHtml,
  generateCareerPortfolioPdf,
};
