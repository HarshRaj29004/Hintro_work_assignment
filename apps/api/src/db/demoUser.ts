import { prisma } from './prisma';

const DEMO_EMAIL = 'demo@local';

export const getDemoUserId = async () => {
  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
    select: { id: true }
  });

  if (existing) {
    return existing.id;
  }

  const created = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      passwordHash: 'demo',
      name: 'Demo User'
    },
    select: { id: true }
  });

  return created.id;
};
