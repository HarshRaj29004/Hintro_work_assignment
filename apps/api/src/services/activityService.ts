import { prisma } from '../db/prisma';
import type { InputJsonValue } from '@prisma/client/runtime/library';

type ActivityInput = {
  boardId: string;
  taskId?: string | null;
  actorId: string;
  action: string;
  metadata?: Record<string, unknown>;
};

export const logActivity = async ({
  boardId,
  taskId,
  actorId,
  action,
  metadata
}: ActivityInput) =>
  prisma.activity.create({
    data: {
      boardId,
      taskId: taskId ?? null,
      actorId,
      action,
      metadata: (metadata ?? {}) as InputJsonValue
    }
  });
