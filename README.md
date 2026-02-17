# Real-Time Task Collaboration Platform

## Overview
This monorepo contains a React SPA frontend and a Node/Express API with Socket.IO and PostgreSQL. It supports boards, lists, tasks, realtime updates, activity feed, and JWT-based authentication.

## Features
- Boards, lists, and tasks with CRUD operations
- Drag-and-drop task movement across lists
- Inline task editing and task deletion
- Activity feed with realtime updates
- JWT authentication with login/signup
- Socket.IO realtime sync across clients

## Tech Stack
- Frontend: React 18, Vite, Zustand, @dnd-kit
- Backend: Node.js, Express, Prisma, Socket.IO
- Database: PostgreSQL (Docker)
- Auth: JWT (access + refresh), bcrypt

## Project Structure
- apps/web: React SPA
- apps/api: Express API + Socket.IO
- packages/shared: Shared TypeScript types

## Setup Instructions
### 1) Install dependencies
```
npm install
```

### 2) Start PostgreSQL with Docker
```
docker compose up -d
```

### 3) Configure environment variables
Copy `.env.example` to `.env` in the repo root and in apps/api if needed, then ensure the following:
```
DATABASE_URL=postgresql://hintro_user:hintro_pass@localhost:5432/hintro
JWT_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret
API_PORT=4000
CLIENT_ORIGIN=http://localhost:5173
```

### 4) Run database migrations
```
cd apps/api/prisma
npx prisma migrate dev --name init
```

### 5) Start the app
```
npm run dev
```

### Ports
- Web: http://localhost:5173
- API: http://localhost:4000

## Demo Credentials
If you haven't created a user yet, sign up using these demo credentials:

```
Email: demo@hintro.local
Password: DemoPass123
Name: Demo User
```

You can also use any valid email/password to create a new account.

## Architecture Explanation
### Frontend
- React SPA built with Vite
- Zustand for UI and auth state
- API layer in apps/web/src/api/http.ts
- Socket.IO client for realtime updates
- BoardPage is the main workspace screen

### Backend
- Express API with feature-based routes (boards, lists, tasks, auth, activity)
- Prisma ORM for PostgreSQL
- Socket.IO server with board-scoped rooms (board:${boardId})
- Activity logging for all CRUD changes

### Realtime Flow
1. Client joins room: `board:${boardId}`
2. Server emits events (task:created/updated/deleted, list:created/updated/deleted, board:updated)
3. Clients refresh board data and activity feed on events

## API Documentation
### Auth
- POST `/api/auth/signup`
	- Body: `{ email, password, name }`
	- Returns: `{ user, accessToken, refreshToken }`
- POST `/api/auth/login`
	- Body: `{ email, password }`
	- Returns: `{ user, accessToken, refreshToken }`
- POST `/api/auth/refresh`
	- Body: `{ refreshToken }`
	- Returns: `{ accessToken }`

### Boards
- GET `/api/boards?page=1&limit=20&search=...`
- POST `/api/boards` (auth required)
	- Body: `{ name, description? }`
- GET `/api/boards/:id` (auth required)
- PATCH `/api/boards/:id` (auth required)
	- Body: `{ name?, description? }`
- DELETE `/api/boards/:id` (auth required)

### Lists
- POST `/api/lists/board/:boardId` (auth required)
	- Body: `{ name }`
- PATCH `/api/lists/:id` (auth required)
	- Body: `{ name?, position? }`
- DELETE `/api/lists/:id` (auth required)

### Tasks
- POST `/api/tasks/list/:listId` (auth required)
	- Body: `{ title, description?, status?, dueDate? }`
- PATCH `/api/tasks/:id` (auth required)
	- Body: `{ title?, description?, status?, dueDate?, listId?, position? }`
- DELETE `/api/tasks/:id` (auth required)

### Activity
- GET `/api/activity/board/:boardId?page=1&limit=20` (auth required)

## Assumptions
- Single workspace/board view at a time
- Activity feed is board-scoped
- JWT access tokens are stored in localStorage

## Trade-offs
- Access token stored in localStorage for simplicity (not httpOnly)
- Realtime updates trigger a refresh of board data rather than granular client-side patching
- Basic auth UI without multi-factor or password reset

## Git Submission Notes
Ensure the entire repo (frontend + backend) is committed and pushed to your Git provider.

Recommended steps:
```
git status
git add .
git commit -m "Complete realtime task collaboration platform"
git push
```
