# API: Agents

## Listar Agentes

```http
GET /api/agents
```

### Response

```json
[
  {
    "id": "O2FuGG_wWYY6",
    "name": "Team Lead",
    "role": "team_lead",
    "description": "Orchestrates the team...",
    "systemPrompt": "You are the Team Lead...",
    "avatar": "👑",
    "color": "#8B5CF6",
    "model": "opus",
    "capabilities": ["orchestrate", "decompose", "assign", "review", "communicate"],
    "allowedTools": ["Read", "Glob", "Grep", "Bash", "Agent"],
    "mcpServers": [],
    "permissionMode": "dontAsk",
    "maxBudgetUsd": 5,
    "isBuiltIn": true,
    "isActive": true,
    "createdAt": 1773232250843,
    "updatedAt": 1773232250843
  }
]
```

::: info JSON fields
`capabilities`, `allowedTools`, y `mcpServers` se almacenan como JSON strings en SQLite y se parsean automaticamente en las respuestas.
:::

## Crear Agente

```http
POST /api/agents
Content-Type: application/json
```

### Body

```json
{
  "name": "Backend Dev",
  "role": "backend",
  "description": "API and database development",
  "systemPrompt": "You are the Backend Developer...",
  "avatar": "🔧",
  "color": "#10B981",
  "model": "sonnet",
  "capabilities": ["implement", "refactor", "test", "debug"],
  "allowedTools": ["Read", "Edit", "Write", "Glob", "Grep", "Bash"],
  "mcpServers": [],
  "permissionMode": "dontAsk",
  "maxBudgetUsd": 3
}
```

| Campo | Tipo | Requerido |
|---|---|---|
| `name` | string | Si |
| `role` | AgentRole | Si |
| `model` | `opus\|sonnet\|haiku` | No (default: `sonnet`) |
| Otros | - | No |

## Obtener Agente

```http
GET /api/agents/{id}
```

## Actualizar Agente

```http
PATCH /api/agents/{id}
Content-Type: application/json
```

### Body

Cualquier campo actualizable. Booleans (`isActive`) se convierten automaticamente a 0/1 para SQLite.

```json
{
  "name": "Senior Backend Dev",
  "maxBudgetUsd": 5,
  "isActive": false
}
```

## Eliminar Agente

```http
DELETE /api/agents/{id}
```

::: warning Built-in
Los agentes con `isBuiltIn: true` no se pueden eliminar. Devuelve `403`.
:::

### Response

```json
{
  "success": true
}
```
