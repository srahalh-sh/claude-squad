# Claude Code CLI

Claude Code CLI es el **motor de ejecucion** de todos los agentes. Cada agente es una sesion independiente del CLI con su propia configuracion.

## Requisitos

```bash
# Instalar Claude Code CLI
npm install -g @anthropic-ai/claude-code

# Autenticar
claude auth

# Verificar
claude --version
```

## Como se Usa

Claude Squad **no usa la API de Anthropic directamente**. En su lugar, spawna procesos del CLI con `--output-format stream-json` para obtener eventos estructurados en tiempo real.

### Flujo

```
                    AgentExecutor
                        │
        ┌───────────────┼───────────────┐
        │                               │
        ▼ (ejecucion larga)             ▼ (ejecutar una vez)
    spawn()                         runOnce()
        │                               │
        ├→ stdout: stream-json     ├→ stdout: full text
        ├→ OutputParser            ├→ collectResponse()
        ├→ EventBus                └→ return parsed result
        └→ SSE → UI
```

### Metodos de ClaudeCLI

#### spawn() - Streaming (agentes autonomos)

```typescript
const process = await claudeCLI.spawn({
  model: 'claude-opus-4-5',
  systemPrompt: '...',
  worktreePath: '/path',
  maxDurationMs: 600000, // 10 min (default)
});
// Emite eventos via EventBus continuamente
```

#### runOnce() - Bloqueante (respuestas de chat)

```typescript
const result = await claudeCLI.runOnce({
  model: 'claude-sonnet-4-5',
  systemPrompt: '...',
  prompt: 'User question...',
  maxDurationMs: 600000,
});
// Retorna texto completo cuando termina
```

### Argumentos del CLI

| Flag | Valor | Descripcion |
|---|---|---|
| `--output-format` | `stream-json` o `text` | Formato de salida |
| `--model` | `claude-opus-4-5` | Modelo a usar |
| `--system-prompt` | `<prompt>` | System prompt del agente |
| `--permission-mode` | `bypassPermissions` | Modo de permisos |
| `--max-budget-usd` | `3` | Limite de gasto |
| `--allowedTools` | `Read,Edit,...` | Herramientas permitidas |
| `--mcp-config` | `<path>` | Configuracion MCP |
| `-p` | `<prompt>` | Prompt de la tarea |

### Timeout de Procesos

Ambos `spawn()` y `runOnce()` soportan `maxDurationMs` (default 10 minutos):

```
Process activo
  │ (time > maxDurationMs)
  ▼
  SIGTERM (graceful shutdown)
    │ (no termina en 5s)
    ▼
    SIGKILL (force kill)
      │
      ▼
    status: failed
```

## Sesiones

El `SessionManager` gestiona las sesiones activas:

```typescript
// Iniciar sesion
sessionManager.startSession({
  agentId: 'abc',
  taskId: 'xyz',
  sessionId: 'session-1',
  model: 'claude-sonnet-4-5',
  prompt: 'Implement login page...',
  worktreePath: '/path/to/worktree',
});

// Obtener sesion activa
const session = sessionManager.getSession('session-1');

// Detener sesion
sessionManager.stopSession('session-1');

// Listar sesiones activas
const active = sessionManager.getActiveSessions();
```

## Stream de Eventos

El CLI produce eventos JSON en stdout que se parsean en tipos:

| Tipo | Descripcion |
|---|---|
| `assistant` | Mensaje de texto del agente |
| `tool_use` | Uso de herramienta (Read, Edit, Bash...) |
| `tool_result` | Resultado de la herramienta |
| `system` | Mensaje del sistema |
| `result` | Resultado final de la sesion |

Estos eventos se emiten via EventBus y se envian al cliente via SSE en `/api/claude/stream`.

## Verificar Estado

```
GET /api/claude/status
→ { isAuthenticated: true, version: "2.1.63", error: null }
```

## API de Sesiones

```
POST /api/claude/execute
  Body: { taskId, agentId, prompt, worktreePath? }
  → { sessionId, processId }

GET  /api/claude/stream?sessionId=xxx
  → text/event-stream (SSE)

GET  /api/claude/sessions/{id}
  → { session, isActive }

DELETE /api/claude/sessions/{id}
  → Stop session
```
