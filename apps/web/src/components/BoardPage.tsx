import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import { apiGet, apiPatch, apiPost } from '../api/http';
import { getSocket } from '../api/socket';
import { useUIStore } from '../state/uiStore';
import { useAuthStore } from '../state/authStore';

type ApiTask = {
  id: string;
  listId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  status: string;
  position: number;
};

type ApiList = {
  id: string;
  boardId: string;
  name: string;
  position: number;
  tasks?: ApiTask[];
};

type ApiBoard = {
  id: string;
  name: string;
  description?: string | null;
  lists: ApiList[];
};

type ApiBoardSummary = {
  id: string;
  name: string;
  description?: string | null;
};

type ApiActivity = {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  actorId: string;
};

type Member = {
  id: string;
  name: string;
  color: string;
};

type Task = {
  id: string;
  listId: string;
  title: string;
  description?: string;
  dueDate?: string | null;
  due: string;
  assignees: string[];
  priority: 'low' | 'medium' | 'high';
  position: number;
  status: string;
};

type List = {
  id: string;
  name: string;
  position: number;
  tasks: Task[];
};

const members: Member[] = [
  { id: 'm1', name: 'Ava', color: '#f97316' },
  { id: 'm2', name: 'Noah', color: '#0ea5e9' },
  { id: 'm3', name: 'Mia', color: '#22c55e' },
  { id: 'm4', name: 'Leo', color: '#eab308' }
];

const formatActivity = (item: ApiActivity) => {
  const title = typeof item.metadata?.title === 'string' ? item.metadata.title : 'item';
  const name = typeof item.metadata?.name === 'string' ? item.metadata.name : 'item';

  switch (item.action) {
    case 'board.created':
      return `Board created: ${name}`;
    case 'board.updated':
      return `Board updated: ${name}`;
    case 'list.created':
      return `List created: ${name}`;
    case 'list.updated':
      return `List updated: ${name}`;
    case 'list.deleted':
      return `List deleted: ${name}`;
    case 'task.created':
      return `Task created: ${title}`;
    case 'task.updated':
      return `Task updated: ${title}`;
    case 'task.deleted':
      return `Task deleted: ${title}`;
    default:
      return item.action;
  }
};

const formatActivityTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'just now';
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};

const formatDueDate = (value?: string | null) => {
  if (!value) return 'No due date';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No due date';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const hashString = (value: string) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
};

const pickAssignees = (taskId: string) => {
  const seed = hashString(taskId);
  const primary = members[seed % members.length].id;
  const secondary = members[(seed + 1) % members.length].id;
  return seed % 2 === 0 ? [primary] : [primary, secondary];
};

const getPriority = (task: ApiTask): 'low' | 'medium' | 'high' => {
  if (task.status === 'blocked') return 'high';
  if (task.status === 'done') return 'low';
  return task.position % 2 === 0 ? 'medium' : 'low';
};

const mapTask = (task: ApiTask): Task => ({
  id: task.id,
  listId: task.listId,
  title: task.title,
  description: task.description ?? undefined,
  dueDate: task.dueDate ?? null,
  due: formatDueDate(task.dueDate),
  assignees: pickAssignees(task.id),
  priority: getPriority(task),
  position: task.position,
  status: task.status
});

const mapList = (list: ApiList): List => ({
  id: list.id,
  name: list.name,
  position: list.position,
  tasks: (list.tasks ?? []).map(mapTask)
});

const BoardPage = () => {
  const navigate = useNavigate();
  const { activeBoardId, setActiveBoardId } = useUIStore();
  const { user, logout } = useAuthStore();
  const [connected, setConnected] = useState(false);
  const [boardName, setBoardName] = useState('Boards');
  const [lists, setLists] = useState<List[]>([]);
  const [search, setSearch] = useState('');
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activity, setActivity] = useState<ApiActivity[]>([]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 }
    })
  );

  const loadActivity = useCallback(async (boardId: string) => {
    try {
      const response = await apiGet<{ items: ApiActivity[] }>(
        `/api/activity/board/${boardId}?page=1&limit=6`
      );
      setActivity(response.items);
    } catch (err) {
      setActivity([]);
    }
  }, []);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let boardId = activeBoardId;

      if (!boardId) {
        const boards = await apiGet<{ items: ApiBoardSummary[] }>(`/api/boards`);
        boardId = boards.items[0]?.id;

        if (!boardId) {
          const created = await apiPost<ApiBoardSummary>(`/api/boards`, {
            name: 'Product Sprint',
            description: 'Default demo board'
          });
          boardId = created.id;
        }
      }

      if (!boardId) {
        throw new Error('No board available');
      }

      setActiveBoardId(boardId);
      const board = await apiGet<ApiBoard>(`/api/boards/${boardId}`);
      setBoardName(board.name);
      setLists(board.lists.map(mapList));
      await loadActivity(boardId);
    } catch (err) {
      setError('Failed to load board data. Start the API and try again.');
    } finally {
      setLoading(false);
    }
  }, [activeBoardId, loadActivity, setActiveBoardId]);

  useEffect(() => {
    const socket = getSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (!activeBoardId) return;
    const socket = getSocket();
    socket.emit('board:join', activeBoardId);

    const refreshEvents = [
      'board:updated',
      'list:created',
      'list:updated',
      'list:deleted',
      'task:created',
      'task:updated',
      'task:deleted'
    ];

    const activityEvents = ['activity:created'];

    const onRefresh = (payload?: { boardId?: string }) => {
      if (!payload?.boardId || payload.boardId === activeBoardId) {
        void loadBoard();
      }
    };

    const onActivity = (payload?: { boardId?: string }) => {
      if (payload?.boardId === activeBoardId) {
        void loadActivity(activeBoardId);
      }
    };

    refreshEvents.forEach((event) => socket.on(event, onRefresh));
    activityEvents.forEach((event) => socket.on(event, onActivity));

    return () => {
      refreshEvents.forEach((event) => socket.off(event, onRefresh));
      activityEvents.forEach((event) => socket.off(event, onActivity));
    };
  }, [activeBoardId, loadActivity, loadBoard]);

  const filteredLists = useMemo(() => {
    if (!search.trim()) {
      return lists;
    }
    const term = search.trim().toLowerCase();
    return lists.map((list) => ({
      ...list,
      tasks: list.tasks.filter((task) => task.title.toLowerCase().includes(term))
    }));
  }, [lists, search]);

  const handleAddTask = async (listId: string) => {
    try {
      const created = await apiPost<ApiTask>(`/api/tasks/list/${listId}`, {
        title: 'New task',
        description: 'Define scope and owner.'
      });
      setLists((prev) =>
        prev.map((list) =>
          list.id === listId ? { ...list, tasks: [mapTask(created), ...list.tasks] } : list
        )
      );
    } catch (err) {
      setError('Failed to create task.');
    }
  };

  const handleAddList = async () => {
    if (!activeBoardId) return;
    try {
      const created = await apiPost<ApiList>(`/api/lists/board/${activeBoardId}`, {
        name: 'New list'
      });
      setLists((prev) => [...prev, mapList({ ...created, tasks: [] })]);
    } catch (err) {
      setError('Failed to create list.');
    }
  };

  const moveTask = (
    prev: List[],
    sourceListId: string,
    targetListId: string,
    taskId: string,
    targetIndex: number
  ) => {
    const normalize = (tasks: Task[]) => tasks.map((task, index) => ({ ...task, position: index }));

    if (sourceListId === targetListId) {
      return prev.map((list) => {
        if (list.id !== sourceListId) return list;
        const currentIndex = list.tasks.findIndex((task) => task.id === taskId);
        if (currentIndex === -1 || currentIndex === targetIndex) return list;
        const updated = [...list.tasks];
        const [moved] = updated.splice(currentIndex, 1);
        updated.splice(targetIndex, 0, moved);
        return { ...list, tasks: normalize(updated) };
      });
    }

    let movedTask: Task | null = null;
    const next = prev.map((list) => {
      if (list.id !== sourceListId) return list;
      const updated = list.tasks.filter((task) => {
        if (task.id === taskId) {
          movedTask = task;
          return false;
        }
        return true;
      });
      return { ...list, tasks: normalize(updated) };
    });

    if (!movedTask) return prev;

    return next.map((list) => {
      if (list.id !== targetListId) return list;
      const updated = [...list.tasks];
      updated.splice(targetIndex, 0, { ...movedTask, listId: targetListId });
      return { ...list, tasks: normalize(updated) };
    });
  };

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>{boardName}</h1>
          <p className="status">Realtime: {connected ? 'connected' : 'disconnected'}</p>
          {error ? <p className="status">{error}</p> : null}
        </div>
        <div className="header-actions">
          {user && <span className="user-name">👤 {user.name}</span>}
          <button className="ghost" onClick={() => void loadBoard()}>
            Refresh board
          </button>
          <button className="primary" onClick={handleAddList}>
            New list
          </button>
          <button className="ghost" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </header>

      <section className="board-shell">
        <aside className="nav">
          <div className="nav-block">
            <h3>Boards</h3>
            <button className="nav-item active">{boardName}</button>
            <button className="nav-item" onClick={handleAddList}>
              + Add list
            </button>
          </div>
          <div className="nav-block">
            <h3>Members</h3>
            <div className="member-stack">
              {members.map((member) => (
                <span key={member.id} className="avatar" style={{ background: member.color }}>
                  {member.name.slice(0, 1)}
                </span>
              ))}
            </div>
          </div>
        </aside>

        <main className="board">
          <div className="board-toolbar">
            <div className="search">
              <span>Search</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Filter tasks by title"
              />
            </div>
            <div className="toolbar-actions">
              <button className="ghost">Sort</button>
              <button className="ghost">Filter</button>
              <button className="primary" onClick={handleAddList}>
                New list
              </button>
            </div>
          </div>

          {loading ? <p className="status">Loading board...</p> : null}

          <DndContext
            sensors={sensors}
            onDragStart={(event) => {
              const data = event.active.data.current as { type?: string; task?: Task } | undefined;
              if (data?.type === 'task' && data.task) {
                setActiveTask(data.task);
              }
            }}
            onDragEnd={(event) => {
              const activeData = event.active.data.current as
                | { type?: string; listId?: string; taskId?: string }
                | undefined;
              const overData = event.over?.data.current as
                | { type?: string; listId?: string; taskId?: string }
                | undefined;

              setActiveTask(null);

              if (!activeData?.taskId || !activeData.listId || !overData?.listId) return;

              const sourceListId = activeData.listId;
              const targetListId = overData.listId;

              if (sourceListId === targetListId && overData.taskId === activeData.taskId) return;

              let targetIndex = 0;
              if (overData.type === 'list') {
                const list = lists.find((item) => item.id === targetListId);
                targetIndex = list ? list.tasks.length : 0;
              }

              if (overData.type === 'task' && overData.taskId) {
                const list = lists.find((item) => item.id === targetListId);
                const index = list?.tasks.findIndex((task) => task.id === overData.taskId) ?? 0;
                targetIndex = Math.max(index, 0);
              }

              setLists((prev) => moveTask(prev, sourceListId, targetListId, activeData.taskId, targetIndex));

              void apiPatch(`/api/tasks/${activeData.taskId}`, {
                listId: targetListId,
                position: targetIndex
              }).catch(() => setError('Failed to update task position.'));
            }}
          >
            <div className="list-grid">
              {filteredLists.map((list) => (
                <ListColumn
                  key={list.id}
                  list={list}
                  members={members}
                  onAddTask={() => void handleAddTask(list.id)}
                />
              ))}
            </div>
            <DragOverlay>
              {activeTask ? (
                <div className="task-card dragging">
                  <h4>{activeTask.title}</h4>
                  <p>{activeTask.description}</p>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </main>

        <aside className="activity">
          <div className="activity-header">
            <h3>Activity</h3>
            <button className="ghost">View all</button>
          </div>
          <div className="activity-list">
            {activity.map((item) => (
              <div key={item.id} className="activity-item">
                <p>{formatActivity(item)}</p>
                <span>{formatActivityTime(item.createdAt)}</span>
              </div>
            ))}
          </div>
          <div className="pagination">
            <button className="ghost">Prev</button>
            <span>1 / 4</span>
            <button className="ghost">Next</button>
          </div>
        </aside>
      </section>
    </div>
  );
};

const ListColumn = ({
  list,
  members,
  onAddTask
}: {
  list: List;
  members: Member[];
  onAddTask: () => void;
}) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `list-${list.id}`,
    data: { type: 'list', listId: list.id }
  });

  return (
    <section ref={setNodeRef} className={`list ${isOver ? 'over' : ''}`}>
      <div className="list-header">
        <h3>{list.name}</h3>
        <span className="pill">{list.tasks.length}</span>
      </div>
      <div className="task-stack">
        {list.tasks.map((task) => (
          <TaskCard key={task.id} task={task} listId={list.id} members={members} />
        ))}
      </div>
      <button className="ghost add-task" onClick={onAddTask}>
        + Add task
      </button>
    </section>
  );
};

const TaskCard = ({
  task,
  listId,
  members
}: {
  task: Task;
  listId: string;
  members: Member[];
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDesc, setEditDesc] = useState(task.description ?? '');

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { type: 'task', listId, taskId: task.id, task }
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `task-${task.id}`,
    data: { type: 'task', listId, taskId: task.id }
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  const assignees = members.filter((member) => task.assignees.includes(member.id));

  const handleSave = async () => {
    try {
      await apiPatch(`/api/tasks/${task.id}`, {
        title: editTitle || task.title,
        description: editDesc || null
      });
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update task', err);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this task?')) return;
    try {
      await apiDelete(`/api/tasks/${task.id}`);
    } catch (err) {
      console.error('Failed to delete task', err);
    }
  };

  return (
    <article
      ref={(node) => {
        setNodeRef(node);
        setDropRef(node);
      }}
      className={`task-card ${isDragging ? 'dragging' : ''} ${isOver ? 'over' : ''}`}
      style={style}
      {...(isEditing ? {} : { ...listeners, ...attributes })}
    >
      <div className={`priority ${task.priority}`}>{task.priority}</div>
      {isEditing ? (
        <div className="task-edit">
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="task-edit-input"
            placeholder="Task title"
          />
          <textarea
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            className="task-edit-input"
            placeholder="Description"
            rows={2}
          />
          <div className="task-edit-actions">
            <button className="ghost" onClick={() => void handleSave()}>
              Save
            </button>
            <button className="ghost" onClick={() => setIsEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <h4 onClick={() => setIsEditing(true)} style={{ cursor: 'pointer' }}>
            {task.title}
          </h4>
          <p onClick={() => setIsEditing(true)} style={{ cursor: 'pointer' }}>
            {task.description}
          </p>
          <button className="task-delete-btn" onClick={() => void handleDelete()} title="Delete task">
            ✕
          </button>
        </>
      )}
      <div className="task-footer">
        <span>{task.due}</span>
        <div className="member-stack">
          {assignees.map((member) => (
            <span key={member.id} className="avatar" style={{ background: member.color }}>
              {member.name.slice(0, 1)}
            </span>
          ))}
        </div>
      </div>
    </article>
  );
};

export default BoardPage;
