import { Router } from 'express';
import { prisma } from '../db/prisma';
import { emitBoardEvent } from '../realtime/events';
import { logActivity } from '../services/activityService';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.post('/board/:boardId', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const { name, position } = req.body as { name?: string; position?: number };
    if (!name) {
      return res.status(400).json({ error: 'List name is required.' });
    }

    const last = await prisma.list.findFirst({
      where: { boardId: req.params.boardId },
      orderBy: { position: 'desc' },
      select: { position: true }
    });

    const list = await prisma.list.create({
      data: {
        boardId: req.params.boardId,
        name,
        position: position ?? (last?.position ?? -1) + 1
      }
    });

    await logActivity({
      boardId: list.boardId,
      actorId: userId,
      action: 'list.created',
      metadata: { listId: list.id, name: list.name }
    });

    emitBoardEvent(list.boardId, 'list:created', { boardId: list.boardId, list });
    emitBoardEvent(list.boardId, 'activity:created', { boardId: list.boardId });

    res.status(201).json(list);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create list.' });
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const { name, position } = req.body as { name?: string; position?: number };
    const list = await prisma.list.update({
      where: { id: req.params.id },
      data: { name, position }
    });

    await logActivity({
      boardId: list.boardId,
      actorId: userId,
      action: 'list.updated',
      metadata: { listId: list.id, name: list.name }
    });

    emitBoardEvent(list.boardId, 'list:updated', { boardId: list.boardId, list });
    emitBoardEvent(list.boardId, 'activity:created', { boardId: list.boardId });

    res.json(list);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update list.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const existing = await prisma.list.findUnique({
      where: { id: req.params.id },
      select: { boardId: true, name: true }
    });
    if (!existing) {
      return res.status(404).json({ error: 'List not found.' });
    }

    await prisma.task.deleteMany({ where: { listId: req.params.id } });
    await prisma.list.delete({ where: { id: req.params.id } });

    await logActivity({
      boardId: existing.boardId,
      actorId: userId,
      action: 'list.deleted',
      metadata: { name: existing.name }
    });

    emitBoardEvent(existing.boardId, 'list:deleted', { boardId: existing.boardId });
    emitBoardEvent(existing.boardId, 'activity:created', { boardId: existing.boardId });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete list.' });
  }
});

export default router;
