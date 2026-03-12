# Instalacion

## Requisitos del Sistema

| Requisito | Version Minima | Notas |
|---|---|---|
| Node.js | 18.0+ | Recomendado 20.x LTS |
| pnpm | 8.0+ | `npm install -g pnpm` |
| Git | 2.20+ | Soporte de worktrees |
| Claude Code CLI | Ultima | `npm install -g @anthropic-ai/claude-code` |
| GitHub CLI | 2.0+ | Opcional, para PRs |
| macOS/Linux | - | Windows con WSL |

## Instalacion desde Codigo Fuente

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/claude-squad.git
cd claude-squad

# 2. Instalar dependencias
pnpm install

# 3. Iniciar en modo desarrollo
pnpm dev
```

La aplicacion estara disponible en `http://localhost:3000`.

## Build de Produccion

```bash
# Compilar para produccion
pnpm build

# Iniciar servidor de produccion
pnpm start
```

## Base de Datos

Claude Squad usa **SQLite** con Drizzle ORM. La base de datos se crea automaticamente en:

```
.claude-squad/data.db
```

La primera vez que accedes a la app, se ejecutan las migraciones y se crean los 4 agentes por defecto.

### Resetear la Base de Datos

Si necesitas empezar de cero:

```bash
rm -rf .claude-squad/data.db
# La proxima vez que inicies, se recreara
```

## Variables de Entorno

Claude Squad no requiere variables de entorno por defecto. Toda la configuracion se hace desde la UI en **Settings**.

Las credenciales de Jira se almacenan cifradas con **AES-256-GCM** en la base de datos.

## Estructura de Directorios

```
claude-squad/
├── app/                    # Next.js App Router pages & API routes
│   ├── api/                # Backend API endpoints
│   ├── dashboard/          # Kanban board page
│   ├── agents/             # Agent management page
│   ├── metrics/            # Metrics dashboard
│   └── settings/           # Settings pages
├── components/             # React components
│   ├── board/              # Kanban board components
│   ├── chat/               # Chat system components
│   ├── agents/             # Agent editor components
│   ├── layout/             # App layout (sidebar, header, chat panel)
│   └── ui/                 # shadcn/ui base components
├── lib/                    # Core libraries
│   ├── db/                 # Database schema, connection, migrations
│   ├── claude/             # Claude CLI integration
│   ├── agents/             # Agent executor, orchestrator, team lead
│   ├── jira/               # Jira client
│   ├── github/             # GitHub client
│   ├── worktree/           # Git worktree manager
│   ├── memory/             # Agent memory store
│   └── mcp/                # MCP bridge & tools
├── stores/                 # Zustand client-side stores
├── hooks/                  # React hooks (TanStack Query)
├── types/                  # TypeScript type definitions
├── data/                   # Default agent profiles
└── docs/                   # Esta documentacion (VitePress)
```

## Solucionar Problemas

### better-sqlite3 no compila

Si ves un error sobre `better_sqlite3.node`:

```bash
# Reconstruir los bindings nativos
cd node_modules/.pnpm/better-sqlite3@*/node_modules/better-sqlite3
npx node-gyp rebuild
```

### Claude CLI no detectado

```bash
# Verificar que esta en el PATH
which claude

# Autenticar si es necesario
claude auth
```

### Puerto 3000 ocupado

```bash
# Usar un puerto diferente
PORT=3001 pnpm dev
```
