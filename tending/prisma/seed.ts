import prisma from '../config/prisma-client.ts';
import { GARDENERS_SERVICE_URL, GROVE_SERVICE_URL, INTERNAL_SERVICE_SECRET } from '../config/env.config.ts';

// NOTE: this script is not idempotent like gardeners'/grove's seed scripts —
// session/penalty have no unique field to upsert on. Running it twice creates
// duplicate rows. Penalty for a one-off test seed, just don't re-run blindly.

const ADMIN_EMAIL = 'curator@mionchoillte.local';

const userEmails = [
  'elara.woods@mionchoillte.local',
  'silas.green@mionchoillte.local',
  'aria.leaf@mionchoillte.local',
  'orion.root@mionchoillte.local',
  'luna.bloom@mionchoillte.local',
  'atlas.stone@mionchoillte.local',
  'nova.seed@mionchoillte.local',
  'rowan.branch@mionchoillte.local',
];

const accessionNumbers = [
  '9780000000001', // Monstera Deliciosa
  '9780000000002', // Ficus Lyrata
  '9780000000004', // Red-Eared Slider
  '9780000000007', // Amanita Muscaria
  '9780000000009', // Amethyst Geode
  '9780000000011', // Antique Brass Compass
  '9780000000013', // Holy Basil (Tulsi)
  '9780000000015', // Heirloom Tomato Seeds
];

async function resolveUserId(email: string): Promise<number> {
  const res = await fetch(`${GARDENERS_SERVICE_URL}/api/v1/internal/user/by-email/${email}`, {
    headers: { 'x-internal-secret': INTERNAL_SERVICE_SECRET },
  });
  if (!res.ok) throw new Error(`Could not resolve user for ${email} (status ${res.status})`);
  const data = await res.json();
  return data.id;
}

async function resolveSpecimenId(accessionNumber: string): Promise<number> {
  const res = await fetch(`${GROVE_SERVICE_URL}/api/v1/internal/specimen/by-accession/${accessionNumber}`, {
    headers: { 'x-internal-secret': INTERNAL_SERVICE_SECRET },
  });
  if (!res.ok) throw new Error(`Could not resolve specimen for accession number ${accessionNumber} (status ${res.status})`);
  const data = await res.json();
  return data.id;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  console.log('Resolving user IDs from gardeners service...');
  const adminId = await resolveUserId(ADMIN_EMAIL);
  const userIds: number[] = [];
  for (const email of userEmails) {
    userIds.push(await resolveUserId(email));
  }

  console.log('Resolving specimen IDs from grove service...');
  const specimenIds: number[] = [];
  for (const accessionNumber of accessionNumbers) {
    specimenIds.push(await resolveSpecimenId(accessionNumber));
  }

  // Mix of session states: active (not due yet), wilting, returned
  const sessionPlan = [
    { userIndex: 0, plantIndex: 0, dueInDays: 10, returned: false },  // active
    { userIndex: 1, plantIndex: 1, dueInDays: -3, returned: false },  // wilting
    { userIndex: 2, plantIndex: 2, dueInDays: -1, returned: true },   // returned late
    { userIndex: 3, plantIndex: 3, dueInDays: 14, returned: false },  // active
    { userIndex: 4, plantIndex: 4, dueInDays: -7, returned: false },  // wilting
    { userIndex: 5, plantIndex: 5, dueInDays: 5, returned: true },    // returned on time
    { userIndex: 6, plantIndex: 6, dueInDays: 7, returned: false },   // active
    { userIndex: 7, plantIndex: 7, dueInDays: -5, returned: false },  // wilting
  ];

  console.log('Seeding sessions...');
  for (const l of sessionPlan) {
    await prisma.tending.create({
      data: {
        userId: userIds[l.userIndex],
        specimenId: specimenIds[l.plantIndex],
        tendedAt: daysFromNow(l.dueInDays - 14),
        dueAt: daysFromNow(l.dueInDays),
        returnedAt: l.returned ? daysFromNow(l.dueInDays - 2) : null,
        penaltyAmount: !l.returned && l.dueInDays < 0 ? Math.abs(l.dueInDays) * 5 : 0,
      },
    });
  }
  console.log(`Seeded ${sessionPlan.length} sessions.`);

  // Penalties: mix of paid and unpaid
  const penaltyPlan = [
    { userIndex: 1, amount: 15, reason: 'Wilting return', paid: false },
    { userIndex: 4, amount: 35, reason: 'Wilting return', paid: false },
    { userIndex: 7, amount: 25, reason: 'Wilting return', paid: false },
    { userIndex: 2, amount: 10, reason: 'Late return fee', paid: true },
    { userIndex: 5, amount: 5, reason: 'Damaged cover', paid: true },
  ];

  console.log('Seeding penalties...');
  for (const f of penaltyPlan) {
    await prisma.penalty.create({
      data: {
        userId: userIds[f.userIndex],
        amount: f.amount,
        reason: f.reason,
        issuedBy: adminId,
        paid: f.paid,
      },
    });
  }
  console.log(`Seeded ${penaltyPlan.length} penalties.`);

  console.log('Done.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
