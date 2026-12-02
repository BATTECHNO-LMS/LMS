'use strict';
/**
 * Disposable-PG CMS compatibility checks after mapping + local physical ALTERs.
 */
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '../../../..');
const { loadPhase8bEnv } = require(path.join(root, 'qa/phase-08b/scripts/load-phase8b-env.cjs'));
loadPhase8bEnv();

async function main() {
  const { PrismaClient } = require(path.join(root, 'backend/node_modules/@prisma/client'));
  const prisma = new PrismaClient();
  const results = [];
  const note = (id, ok, detail) => results.push({ id, ok: !!ok, detail });

  try {
    const ann = await prisma.announcements.findMany({ take: 3 });
    note('announcements.findMany', true, { count: ann.length, hasBlocks: 'blocks_usage' in (ann[0] || { blocks_usage: false }) });
  } catch (e) {
    note('announcements.findMany', false, String(e.message).slice(0, 240));
  }

  try {
    const pops = await prisma.managed_popups.findMany({ take: 3 });
    note('managed_popups.findMany', true, { count: pops.length, sampleCta: pops[0]?.cta_label ?? null });
  } catch (e) {
    note('managed_popups.findMany', false, String(e.message).slice(0, 240));
  }

  try {
    const guides = await prisma.user_guides.findMany({ take: 3 });
    note('user_guides.findMany', true, { count: guides.length, version: guides[0]?.version ?? null, canSkip: guides[0]?.can_skip ?? null });
  } catch (e) {
    note('user_guides.findMany', false, String(e.message).slice(0, 240));
  }

  try {
    const created = await prisma.announcements.create({
      data: {
        admin_name: 'phase9-admission-synth',
        title_ar: 'تجربة قبول الإصدار',
        content_ar: 'محتوى اختباري محلي فقط',
        status: 'DRAFT',
        blocks_usage: false,
        cta_label: 'متابعة',
        max_impressions: 3,
      },
    });
    note('announcements.create_draft', true, { id: created.id, blocks_usage: created.blocks_usage, cta_label: created.cta_label });
    const pub = await prisma.announcements.update({
      where: { id: created.id },
      data: { status: 'PUBLISHED', published_at: new Date() },
    });
    note('announcements.publish', true, { status: pub.status });
    await prisma.announcements.delete({ where: { id: created.id } });
    note('announcements.cleanup', true, {});
  } catch (e) {
    note('announcements.write_cycle', false, String(e.message).slice(0, 300));
  }

  try {
    const popup = await prisma.managed_popups.create({
      data: {
        admin_name: 'phase9-popup-synth',
        title_ar: 'نافذة اختبار',
        body_ar: 'نص اختباري',
        status: 'DRAFT',
        cta_label: 'حسناً',
        target_pages: ['/student'],
        max_impressions: 2,
      },
    });
    note('managed_popups.create_draft', true, { id: popup.id, cta_label: popup.cta_label, pages: popup.target_pages });
    await prisma.managed_popups.delete({ where: { id: popup.id } });
    note('managed_popups.cleanup', true, {});
  } catch (e) {
    note('managed_popups.write_cycle', false, String(e.message).slice(0, 300));
  }

  await prisma.$disconnect();
  const dest = path.join(__dirname, '..', 'manifests', 'cms-compatibility-results.json');
  const summary = {
    measuredAt: new Date().toISOString(),
    pass: results.filter((r) => r.ok).length,
    fail: results.filter((r) => !r.ok).length,
    results,
  };
  fs.writeFileSync(dest, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
  process.exit(summary.fail ? 1 : 0);
}

main().catch((e) => {
  console.error('ERR', String(e && e.message ? e.message : e).slice(0, 400));
  process.exit(1);
});
