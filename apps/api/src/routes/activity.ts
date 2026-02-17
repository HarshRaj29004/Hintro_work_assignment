import { Router } from 'express';
import { prisma } from '../db/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/board/:boardId', requireAuth, async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page || 1), 1);
    const pageSize = Math.min(Math.max(Number(req.query.limit || 20), 1), 50);

    const [total, items] = await prisma.$transaction([
      prisma.activity.count({ where: { boardId: req.params.boardId } }),
      prisma.activity.findMany({
        where: { boardId: req.params.boardId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    res.json({ items, page, total, pageSize });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load activity.' });
  }
});

export default router;
