export type Board = {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
};

export type List = {
  id: string;
  boardId: string;
  name: string;
  position: number;
};

export type Task = {
  id: string;
  listId: string;
  title: string;
  description?: string;
  position: number;
  status: string;
  dueDate?: string;
};

export type Activity = {
  id: string;
  boardId: string;
  taskId?: string;
  actorId: string;
  action: string;
  createdAt: string;
};
