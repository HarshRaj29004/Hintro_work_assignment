import { Router } from 'express';
import { prisma } from '../db/prisma';
import { emitBoardEvent } from '../realtime/events';
import { logActivity } from '../services/activityService';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.post('/list/:listId', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const { title, description, status, dueDate } = req.body as {
      title?: string;
      description?: string;
      status?: string;
      dueDate?: string;
    };

    if (!title) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    const list = await prisma.list.findUnique({
      where: { id: req.params.listId },
      select: { boardId: true }
    });

    if (!list) {
      return res.status(404).json({ error: 'List not found.' });
    }

    const last = await prisma.task.findFirst({
      where: { listId: req.params.listId },
      orderBy: { position: 'desc' },
      select: { position: true }
    });

    const createdBy = userId;
    const task = await prisma.task.create({
      data: {
        listId: req.params.listId,
        title,
        description,
        status: status ?? 'open',
        dueDate: dueDate ? new Date(dueDate) : null,
        position: (last?.position ?? -1) + 1,
        createdBy
      }
    });

    await logActivity({
      boardId: list.boardId,
      taskId: task.id,
      actorId: createdBy,
      action: 'task.created',
      metadata: { title: task.title }
    });

    emitBoardEvent(list.boardId, 'task:created', { boardId: list.boardId, task });
    emitBoardEvent(list.boardId, 'activity:created', { boardId: list.boardId });

    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const { title, description, status, dueDate, listId, position } = req.body as {
      title?: string;
      description?: string;
      status?: string;
      dueDate?: string;
      listId?: string;
      position?: number;
    };

    const existing = await prisma.task.findUnique({
      where: { id: req.params.id },
      select: { listId: true }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const targetListId = listId ?? existing.listId;
    const list = await prisma.list.findUnique({
      where: { id: targetListId },
      select: { boardId: true }
    });

    if (!list) {
      return res.status(404).json({ error: 'List not found.' });
    }

    const data: {
      title?: string;
      description?: string;
      status?: string;
      dueDate?: Date | null;
      listId?: string;
      position?: number;
    } = {};

    if (title !== undefined) data.title = title;
    if (description !== undefined) data.description = description;
    if (status !== undefined) data.status = status;
    if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;

    if (listId) {
      data.listId = listId;
      if (position === undefined) {
        const last = await prisma.task.findFirst({
          where: { listId },
          orderBy: { position: 'desc' },
          select: { position: true }
        });
        data.position = (last?.position ?? -1) + 1;
      }
    }

    if (position !== undefined) data.position = position;

    const task = await prisma.task.update({
      where: { id: req.params.id },
      data
    });

    await logActivity({
      boardId: list.boardId,
      taskId: task.id,
      actorId: userId,
      action: 'task.updated',
      metadata: { title: task.title }
    });

    emitBoardEvent(list.boardId, 'task:updated', { boardId: list.boardId, task });
    emitBoardEvent(list.boardId, 'activity:created', { boardId: list.boardId });

    res.json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const existing = await prisma.task.findUnique({
      where: { id: req.params.id },
      select: { listId: true, title: true }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const list = await prisma.list.findUnique({
      where: { id: existing.listId },
      select: { boardId: true }
    });

    await prisma.task.delete({ where: { id: req.params.id } });

    if (list) {
      await logActivity({
        boardId: list.boardId,
        actorId: userId,
        action: 'task.deleted',
        metadata: { title: existing.title }
      });

      emitBoardEvent(list.boardId, 'task:deleted', { boardId: list.boardId });
      emitBoardEvent(list.boardId, 'activity:created', { boardId: list.boardId });
    }
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

export default router;
