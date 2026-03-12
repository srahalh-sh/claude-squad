# Stack Tecnologico

## Frontend

| Tecnologia | Version | Uso |
|---|---|---|
| **Next.js** | 15 (App Router) | Framework full-stack |
| **React** | 19 | UI library |
| **TypeScript** | 5.x | Type safety |
| **Tailwind CSS** | 4 | Estilos utility-first |
| **shadcn/ui** | base-nova style | Componentes UI (@base-ui/react primitives) |
| **@dnd-kit** | 6.x | Drag & drop para Kanban |
| **Zustand** | 5.x | State management client-side |
| **TanStack Query** | 5.x | Data fetching y cache |
| **Lucide React** | - | Iconos |
| **next-themes** | - | Dark/light mode |

## Backend

| Tecnologia | Uso |
|---|---|
| **Next.js API Routes** | REST API |
| **SQLite** | Base de datos local |
| **better-sqlite3** | Driver nativo de SQLite |
| **Drizzle ORM** | ORM type-safe |
| **SSE** | Streaming en tiempo real |
| **child_process** | Spawn de Claude CLI |
| **AES-256-GCM** | Cifrado de credenciales |

## Herramientas Externas

| Herramienta | Uso |
|---|---|
| **Claude Code CLI** | Motor de ejecucion de agentes |
| **Git** | Control de versiones y worktrees |
| **GitHub CLI (gh)** | Creacion de PRs |
| **Jira REST API** | Importacion de tareas |

## Package Manager

**pnpm** — Rapido, eficiente en disco, hoisting estricto.

## Por que estas decisiones?

### SQLite en vez de PostgreSQL
- **Local-first**: No necesitas un servidor de DB
- **Zero config**: Se crea automaticamente
- **Rapido**: WAL mode para lecturas concurrentes
- **Portable**: Un solo archivo `.db`

### SSE en vez de WebSocket
- **Simplicidad**: No necesita servidor WS separado
- **HTTP nativo**: Compatible con Next.js API routes
- **Reconexion automatica**: El browser re-conecta SSE automaticamente
- **Unidireccional**: Suficiente para streaming de eventos

### Zustand en vez de Redux
- **Minimalista**: Sin boilerplate
- **TypeScript**: Inferencia de tipos nativa
- **Persistence**: middleware `persist` built-in
- **No providers**: Accesible fuera de React

### shadcn/ui base-nova
- **Modernidad**: Usa `@base-ui/react` primitives (no Radix directamente)
- **Personalizable**: Copy-paste, no dependencia
- **Prop `render`**: En vez de `asChild` (nuevo patron)

::: warning Importante
El nuevo shadcn/ui con base-nova **NO** soporta `asChild`. Usa la prop `render` para custom rendering:
```tsx
// Correcto
<DialogTrigger render={<Button />}>Click me</DialogTrigger>

// Incorrecto (NO funciona)
<DialogTrigger asChild><Button>Click me</Button></DialogTrigger>
```
:::
