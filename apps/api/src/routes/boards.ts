import { Router } from 'express';
import { prisma } from '../db/prisma';
import { emitBoardEvent } from '../realtime/events';
import { logActivity } from '../services/activityService';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page || 1), 1);
    const pageSize = Math.min(Math.max(Number(req.query.limit || 20), 1), 50);
    const search = String(req.query.search || '').trim();
    const where = search
      ? { name: { contains: search, mode: 'insensitive' as const } }
      : {};

    const [total, items] = await prisma.$transaction([
      prisma.board.count({ where }),
      prisma.board.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    res.json({ items, page, total, pageSize });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load boards.' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const { name, description } = req.body as { name?: string; description?: string };
    if (!name) {
      return res.status(400).json({ error: 'Board name is required.' });
    }

    const board = await prisma.board.create({
      data: {
        name,
        description,
        createdBy: userId
      }
    });

    await logActivity({
      boardId: board.id,
      actorId: userId,
      action: 'board.created',
      metadata: { name: board.name }
    });

    emitBoardEvent(board.id, 'board:created', { boardId: board.id });
    emitBoardEvent(board.id, 'activity:created', { boardId: board.id });

    res.status(201).json(board);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create board.' });
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const board = await prisma.board.findUnique({
      where: { id: req.params.id },
      include: {
        lists: {
          orderBy: { position: 'asc' },
          include: {
            tasks: { orderBy: { position: 'asc' } }
          }
        }
      }
    });

    if (!board) {
      return res.status(404).json({ error: 'Board not found.' });
    }

    res.json(board);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load board.' });
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const { name, description } = req.body as { name?: string; description?: string };
    const board = await prisma.board.update({
      where: { id: req.params.id },
      data: {
        name,
        description
      }
    });

    await logActivity({
      boardId: board.id,
      actorId: userId,
      action: 'board.updated',
      metadata: { name: board.name }
    });

    emitBoardEvent(board.id, 'board:updated', { boardId: board.id });
    emitBoardEvent(board.id, 'activity:created', { boardId: board.id });

    res.json(board);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update board.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    await prisma.board.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete board.' });
  }
});

export default router;
