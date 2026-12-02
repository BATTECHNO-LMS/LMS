'use strict';
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '../../../..');
const { loadPhase8bEnv } = require(path.join(root, 'qa/phase-08b/scripts/load-phase8b-env.cjs'));
loadPhase8bEnv();
const { PrismaClient } = require(path.join(root, 'backend/node_modules/@prisma/client'));

const results = [];
const note = (id, ok, detail) => results.push({ id, ok: !!ok, detail });

async function main() {
  const prisma = new PrismaClient();
  const seed = JSON.parse(
    fs.readFileSync(path.join(root, 'qa/phase-08b/state/seed-manifest.json'), 'utf8')
  );
  const uniA = seed.ids.uniA;
  const uniB = seed.ids.uniB;
  const popups = require(path.join(root, 'backend/src/modules/popups/popups.service.js'));
  const announcements = require(path.join(
    root,
    'backend/src/modules/announcements/announcements.service.js'
  ));

  const userA = { userId: seed.ids.users.studentA, roles: ['student'], universityId: uniA };
  const userB = { userId: seed.ids.users.studentB, roles: ['student'], universityId: uniB };

  // Isolate targeting checks one published popup at a time (priority queue returns top tier only).
  const uniOnly = await prisma.managed_popups.create({
    data: {
      admin_name: 'cert-popup-uni-a',
      title_ar: 'جامعة أ',
      body_ar: 'محتوى جامعة أ',
      status: 'PUBLISHED',
      priority: 1,
      target_university_ids: [uniA],
      target_roles: ['student'],
      published_at: new Date(),
    },
  });
  let activeA = await popups.listActivePopups(userA, {});
  let activeB = await popups.listActivePopups(userB, {});
  note('uni_a_sees_uni_a_popup', activeA.some((p) => p.id === uniOnly.id), { count: activeA.length });
  note('uni_b_does_not_see_uni_a_popup', !activeB.some((p) => p.id === uniOnly.id), {
    count: activeB.length,
  });
  await prisma.managed_popups.delete({ where: { id: uniOnly.id } });

  const globalPopup = await prisma.managed_popups.create({
    data: {
      admin_name: 'cert-popup-global',
      title_ar: 'عام',
      body_ar: 'محتوى عام',
      status: 'PUBLISHED',
      priority: 1,
      target_university_ids: [],
      target_roles: [],
      published_at: new Date(),
    },
  });
  activeA = await popups.listActivePopups(userA, {});
  activeB = await popups.listActivePopups(userB, {});
  note(
    'empty_university_targets_visible_both',
    activeA.some((p) => p.id === globalPopup.id) && activeB.some((p) => p.id === globalPopup.id),
    { a: activeA.length, b: activeB.length }
  );
  await prisma.managed_popups.delete({ where: { id: globalPopup.id } });

  const draft = await prisma.managed_popups.create({
    data: {
      admin_name: 'cert-popup-draft',
      title_ar: 'مسودة',
      body_ar: 'مسودة',
      status: 'DRAFT',
      target_university_ids: [],
    },
  });
  activeA = await popups.listActivePopups(userA, {});
  note('draft_not_visible', !activeA.some((p) => p.id === draft.id), {});
  await prisma.managed_popups.delete({ where: { id: draft.id } });

  const oppPopup = await prisma.managed_popups.create({
    data: {
      admin_name: 'cert-popup-opp',
      title_ar: 'فرصة',
      body_ar: 'خاص',
      status: 'PUBLISHED',
      priority: 1,
      target_opportunity_id: seed.ids.opportunity,
      published_at: new Date(),
    },
  });
  const withOpp = await popups.listActivePopups(userA, { opportunity_id: seed.ids.opportunity });
  const withoutOpp = await popups.listActivePopups(userA, {});
  note('opportunity_specific_requires_context', withOpp.some((p) => p.id === oppPopup.id), {
    with: withOpp.length,
  });
  note('opportunity_specific_hidden_without_context', !withoutOpp.some((p) => p.id === oppPopup.id), {
    without: withoutOpp.length,
  });
  await prisma.managed_popups.delete({ where: { id: oppPopup.id } });

  const ann = await prisma.announcements.create({
    data: {
      admin_name: 'cert-ann-uni-a',
      title_ar: 'إعلان أ',
      content_ar: 'نص',
      status: 'PUBLISHED',
      published_at: new Date(),
      blocks_usage: false,
      announcement_targets: {
        create: [{ target_type: 'UNIVERSITY', university_id: uniA }],
      },
      announcement_channels: {
        create: [{ channel_code: 'DASHBOARD_CARD', is_enabled: true }],
      },
    },
  });
  const listA = await announcements.listActiveForUser(userA);
  const listB = await announcements.listActiveForUser(userB);
  const norm = (v) => (v && Array.isArray(v.items) ? v.items : []);
  const na = norm(listA);
  const nb = norm(listB);
  note('announcement_uni_a_visible_to_a', na.some((x) => x.id === ann.id), { a: na.length });
  note('announcement_uni_a_hidden_from_b', !nb.some((x) => x.id === ann.id), { b: nb.length });

  await prisma.announcement_channels.deleteMany({ where: { announcement_id: ann.id } });
  await prisma.announcement_targets.deleteMany({ where: { announcement_id: ann.id } });
  await prisma.announcements.delete({ where: { id: ann.id } });

  await prisma.$disconnect();
  const out = {
    measuredAt: new Date().toISOString(),
    pass: results.filter((r) => r.ok).length,
    fail: results.filter((r) => !r.ok).length,
    results,
    targetingSemantics: {
      emptyUniversityArray: 'matches all universities (existing behavior)',
      nullOpportunityOrSession: 'no filter (existing behavior)',
      nonEmptyUniversityArray: 'restricts to listed universities',
    },
  };
  fs.writeFileSync(
    path.join(__dirname, '..', 'manifests', 'cms-tenant-security.json'),
    JSON.stringify(out, null, 2)
  );
  console.log(JSON.stringify(out));
  process.exit(out.fail ? 1 : 0);
}

main().catch((e) => {
  console.error('ERR', String(e && e.message ? e.message : e).slice(0, 500));
  process.exit(1);
});
