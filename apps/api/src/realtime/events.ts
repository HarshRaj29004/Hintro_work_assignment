import { getIO } from './socket';

type EventPayload = Record<string, unknown>;

export const emitBoardEvent = (boardId: string, event: string, payload: EventPayload) => {
  try {
    const io = getIO();
    io.to(`board:${boardId}`).emit(event, payload);
  } catch (error) {
    // Socket not initialized in tests or local scripts.
  }
};
