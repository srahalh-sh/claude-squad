# Arquitectura

Claude Squad es una aplicacion **full-stack local** construida con Next.js 15 que orquesta agentes de IA para desarrollo de software.

## Diagrama General

```
┌─────────────────────────────────────────────────┐
│                   Browser (UI)                   │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  Kanban   │  │  Agents  │  │  Chat Panel   │  │
│  │  Board    │  │  Editor  │  │  (SSE stream) │  │
│  └────┬─────┘  └────┬─────┘  └───────┬───────┘  │
│       │              │                │          │
│  ┌────┴──────────────┴────────────────┴───────┐  │
│  │         Zustand Stores + TanStack Query     │  │
│  └────────────────────┬───────────────────────┘  │
└───────────────────────┼─────────────────────────┘
                        │ HTTP / SSE
┌───────────────────────┼─────────────────────────┐
│               Next.js API Routes                 │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌───────┐ │
│  │Tasks │ │Agents│ │Chat  │ │Claude│ │Memory │ │
│  └──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘ └───┬───┘ │
│     │        │        │        │          │     │
│  ┌──┴────────┴────────┴────────┴──────────┴──┐  │
│  │           Core Libraries (lib/)            │  │
│  │  ┌──────────┐  ┌────────────────────────┐  │  │
│  │  │  Drizzle │  │    Agent Orchestrator   │  │  │
│  │  │  SQLite  │  │  Executor │ Team Lead   │  │  │
│  │  └──────────┘  │  Communication          │  │  │
│  │                 └────────┬───────────────┘  │  │
│  │  ┌──────────┐  ┌────────┴───────────────┐  │  │
│  │  │ EventBus │  │  Claude CLI (spawn)     │  │  │
│  │  │  (SSE)   │  │  Session Manager        │  │  │
│  │  └──────────┘  │  Output Parser          │  │  │
│  │                 └────────────────────────┘  │  │
│  │  ┌──────────────────────────────────────┐  │  │
│  │  │ Jira Client │ GitHub Client │ MCP    │  │  │
│  │  │ Worktree Mgr│ Memory Store  │ Bridge │  │  │
│  │  └──────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────┘
                        │
            ┌───────────┼───────────┐
            │           │           │
       Claude CLI    Git Repos    External
       (processes)   (worktrees)  (Jira/GitHub)
```

## Principios de Diseno

### 1. Local-first
Todo corre en tu maquina. No hay servidores externos excepto las APIs de Anthropic (via CLI), Jira y GitHub.

### 2. CLI como motor
No se usa la API de Anthropic directamente. Claude Code CLI es el motor de ejecucion, lo que permite:
- Autenticacion gestionada por el CLI
- Herramientas built-in (Read, Edit, Bash...)
- Soporte de MCP nativo
- Stream de eventos estructurados

### 3. Aislamiento por worktree
Cada agente trabaja en su propio git worktree, lo que permite:
- Ejecucion paralela sin conflictos
- Branch por tarea
- Rollback facil

### 4. Event-driven
Un EventBus central conecta todos los componentes:
- Claude CLI stdout → EventBus → SSE → UI
- Task updates → EventBus → Chat notifications
- Agent status → EventBus → UI badges

### 5. Extensible
- Agentes definibles desde UI o codigo
- MCP servers por agente
- Roles y capacidades personalizables
