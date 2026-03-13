# Claude Squad

A multi-agent AI development dashboard built on top of the Claude CLI. Coordinate a team of specialized AI agents — Team Lead, Frontend Dev, Designer, QA Engineer — across a Kanban board with real-time execution, GitHub PR automation, and Jira integration.

<img width="3010" height="1654" alt="image" src="https://github.com/user-attachments/assets/56a39b5e-a38a-4031-887f-e892e5af9afd" />

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue) ![libSQL](https://img.shields.io/badge/libSQL-local-green)

## What it does

- **Kanban board** with 4 columns: `Todo → In Progress → In Review → Done`
- **AI agents** execute tasks autonomously via the Claude CLI in isolated git worktrees
- **Auto-pipeline**: drag a task to _In Progress_ → assigned agent starts coding; drag to _In Review_ → QA agent reviews the diff; drag to _Done_ → GitHub PR is created automatically
- **Real-time chat** between agents and the user via Server-Sent Events
- **Real-time agent console** with persistent SSE streaming and structured message history
- **Rich text task descriptions** with image paste/upload support (powered by TipTap)
- **Task ID visibility** — each card shows its internal ID; Jira tasks show both IDs
- **Agent memory** for persistent cross-task context
- **Jira sync** to import/export tickets
- **Multi-project** support with per-project git worktree management

## Requirements

- **Node.js** ≥20 and <22 (required for native module compatibility)
- **Claude CLI** installed and authenticated (`claude --version` should work)
- **Git** (for worktree management)
- **pnpm** (recommended) or npm
- Optional: GitHub CLI (`gh`) for PR automation
- Optional: Jira credentials for issue sync

## Getting Started

### 1. Install dependencies

```bash
npm install
# or
pnpm install
```

### 2. Configure environment

Create a `.env.local` file in the project root:

```env
# Optional: custom path to the claude binary (defaults to 'claude' on PATH)
CLAUDE_BIN=claude

# Optional: override the SQLite database path (defaults to ./data/claude-squad.db)
DATABASE_URL=./data/claude-squad.db
```

> No API keys required — Claude Squad uses the Claude CLI directly, so it inherits your existing `claude` authentication.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

On first run, the database is created automatically and seeded with 4 default agents.

## Project Setup

1. Go to **Settings → Projects** and create a project pointing to a local git repository
2. The project path should be a git repo (used for worktree creation and PR automation)
3. Select the project from the top nav to activate it

## Agents

Four built-in agents are seeded on first run:

| Agent | Role | Model | Responsibilities |
|-------|------|-------|-----------------|
| Team Lead | `team_lead` | Opus | Decomposes epics, creates & assigns tasks, reviews progress |
| Frontend Dev | `frontend` | Sonnet | Implements features, React/Next.js, TypeScript, hooks |
| Designer | `designer` | Sonnet | UI/UX, Tailwind CSS, shadcn/ui, accessibility |
| QA Engineer | `qa` | Sonnet | Code review, testing, validates against acceptance criteria |

You can create custom agents via **Settings → Agents** or the API.

## Workflow

### Manual (drag-and-drop)

1. Create a task in the **Todo** column
2. Assign an agent to the task
3. Drag it to **In Progress** — the agent starts executing autonomously
4. Drag to **In Review** — the QA agent reviews the git diff
5. Drag to **Done** — a GitHub PR is created from the task's worktree branch

### Automated (Team Lead)

1. Start a chat with the **Team Lead** agent
2. Describe your epic or feature request
3. The Team Lead decomposes it into tasks, creates them in the dashboard, assigns agents, and kicks off execution

## API

All data is accessible via REST. The base URL is `http://localhost:3000`.

### Tasks

```bash
# List tasks for a project
GET /api/tasks?projectId=<id>

# Create a task
POST /api/tasks
{ "projectId": "...", "title": "...", "description": "...", "priority": "high|medium|low" }

# Update a task (move column, change status, assign agent)
PATCH /api/tasks/:id
{ "column": "in_progress", "assignedAgentId": "..." }

# Delete a task
DELETE /api/tasks/:id

# Assign / unassign an agent
POST /api/tasks/:id/assign
{ "agentId": "..." }

# Trigger manual execution
POST /api/tasks/:id/execute
```

**Valid columns:** `todo | in_progress | in_review | done`

**Valid statuses:** `todo | draft | coding | plan_review | in_review | merge_conflicts | changes_requested | done | canceled | failed`

### Agents

```bash
GET    /api/agents          # list all agents
POST   /api/agents          # create agent
GET    /api/agents/:id      # get agent
PATCH  /api/agents/:id      # update agent
DELETE /api/agents/:id      # delete (non-built-in only)
```

### Projects

```bash
GET  /api/projects          # list projects
POST /api/projects          # create project
```

### Chat

```bash
GET  /api/chat/rooms                    # list chat rooms
POST /api/chat/rooms                    # create room
GET  /api/chat/rooms/:id/messages       # list messages
POST /api/chat/rooms/:id/messages       # send message
GET  /api/chat/rooms/:id/stream         # SSE stream for real-time messages
```

## Architecture

```
claude-squad/
├── app/
│   ├── api/              # Next.js API routes (REST)
│   └── (pages)/          # App Router pages
├── components/
│   ├── board/            # KanbanBoard, KanbanColumn, TaskCard
│   ├── chat/             # Chat panel, message list
│   └── ui/               # shadcn/ui base components
├── lib/
│   ├── agents/           # Orchestrator, executor, communication, team-lead
│   ├── claude/           # CLI wrapper, output parser, stream events
│   ├── db/               # Drizzle ORM schema, migrations, mappers
│   ├── github/           # PR creation via gh CLI
│   ├── jira/             # Jira REST API client
│   ├── memory/           # Agent memory store
│   └── worktree/         # Git worktree lifecycle management
├── stores/
│   ├── board-store.ts    # Zustand store for task state
│   └── agent-store.ts    # Zustand store for agent state
├── hooks/                # TanStack Query hooks (useTasks, useAgents, …)
├── types/                # TypeScript types (Task, Agent, Chat, …)
└── data/
    └── default-agents.ts # Built-in agent definitions
```

**Key design decisions:**

- **libSQL** (via `@libsql/client`) — zero-infrastructure, single file database at `./data/claude-squad.db`
- **Claude CLI** — agents run as child processes, streamed via SSE to the UI with `--verbose` flag for full output
- **Git worktrees** — each task executes in an isolated worktree, keeping `main` clean
- **Optimistic UI** — task moves update the Kanban board instantly and revert on error
- **TipTap** — rich text editor for task descriptions with image paste/upload support

## Integrations

### Jira

Go to **Settings → Integrations → Jira** and enter:
- Jira base URL (e.g. `https://yourorg.atlassian.net`)
- Email and API token

Then use **Sync from Jira** to import issues as tasks.

### GitHub

Ensure `gh` is installed and authenticated:

```bash
gh auth status
```

PRs are created automatically when tasks move to the `done` column (if the task has a worktree branch with commits).

## Development

```bash
# Type checking
npx tsc --noEmit

# Run dev server with turbopack
npm run dev

# Build for production
npm run build
```

The database auto-migrates on startup. To reset it:

```bash
rm data/claude-squad.db
npm run dev  # re-creates and seeds on next start
```

## License

MIT
