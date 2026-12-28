'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

const titles = {
  '3e85c7b9-674e-4401-badb-f14f3670fb5d': 'Reusable professional task template',
  '5f49e78b-4062-434a-9cab-8a76dd5cbf12': 'Document assignment A',
  'd828a3c5-e3cc-4ce7-9149-3521ce0bce5c': 'Document assignment B',
  '2afb2ab4-d67d-42ad-ba19-641651058c92': 'Clinic operations case study',
  '598556c8-a124-45aa-a02b-4829e07949f4': 'Required specialization deliverable A',
  'b3957e68-efce-4a6b-a2dd-8ce3aa6a232b': 'Required specialization deliverable B',
  'ba1b9822-1c8b-4e68-b912-1c23b27e9252': 'Optional practice deliverable A',
  '62fbed94-b218-4ea7-9cb7-4dc5025299c0': 'Optional practice deliverable B',
  '31bff6e7-0243-448b-a498-c3df18f84341': 'Optional practice deliverable C',
  '989e2865-0bd5-41da-85b2-cc54b84fbdd0': 'Optional practice deliverable D',
  'd085b2a1-14dc-4d9f-91dc-e6580a53d173': 'Programming project deliverable',
  '38b073fc-0c5d-45ed-95e6-28efa98002e2': 'Integrated multidisciplinary clinic system',
  '73eaad24-124f-46f7-b2d3-ca4e8da53750': 'Optional practice deliverable E',
};

(async () => {
  let updated = 0;
  for (const [id, title] of Object.entries(titles)) {
    const result = await prisma.field_training_tasks.updateMany({ where: { id }, data: { title } });
    updated += result.count;
  }
  console.log(JSON.stringify({ updated }));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
