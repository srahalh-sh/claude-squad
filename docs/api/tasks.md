# API: Tasks

## Listar Tareas

```http
GET /api/tasks?projectId={projectId}&column={column}&status={status}&agentId={agentId}
```

### Query Parameters

| Param | Tipo | Requerido | Descripcion |
|---|---|---|---|
| `projectId` | string | Si | ID del proyecto |
| `column` | string | No | Filtrar por columna |
| `status` | string | No | Filtrar por estado |
| `agentId` | string | No | Filtrar por agente asignado |

### Response

```json
{
  "tasks": [
    {
      "id": "VSHitgxS1ug8",
      "projectId": "605eeebn3nHY",
      "title": "Implement login page",
      "description": "Create a login page with email/password form",
      "status": "todo",
      "column": "todo",
      "priority": "high",
      "assignedAgentId": null,
      "jiraKey": null,
      "githubPrUrl": null,
      "githubPrNumber": null,
      "worktreePath": null,
      "worktreeBranch": null,
      "labels": ["frontend", "auth"],
      "orderIndex": 0,
      "claudeSessionId": null,
      "createdAt": 1773232323693,
      "updatedAt": 1773232323693,
      "completedAt": null
    }
  ]
}
```

## Crear Tarea

```http
POST /api/tasks
Content-Type: application/json
```

### Body

```json
{
  "projectId": "605eeebn3nHY",
  "title": "Implement login page",
  "description": "Create a login page with email/password form",
  "priority": "high",
  "labels": ["frontend", "auth"]
}
```

| Campo | Tipo | Requerido |
|---|---|---|
| `projectId` | string | Si |
| `title` | string | Si |
| `description` | string | No |
| `priority` | `low\|medium\|high\|critical` | No (default: `medium`) |
| `labels` | string[] | No |

### Response `201`

```json
{
  "task": { ... }
}
```

## Obtener Tarea

```http
GET /api/tasks/{id}
```

### Response

```json
{
  "task": { ... }
}
```

## Actualizar Tarea

```http
PATCH /api/tasks/{id}
Content-Type: application/json
```

### Body

Cualquier campo actualizable:

```json
{
  "title": "Updated title",
  "status": "coding",
  "column": "in_progress",
  "priority": "critical",
  "labels": ["urgent"]
}
```

::: info Auto-column
Si cambias el `status`, la `column` se actualiza automaticamente segun `STATUS_TO_COLUMN`.
:::

## Eliminar Tarea

```http
DELETE /api/tasks/{id}
```

### Response

```json
{
  "success": true
}
```

## Asignar Agente

```http
POST /api/tasks/{id}/assign
Content-Type: application/json
```

### Body

```json
{
  "agentId": "ZoIhnCQgrgfO"
}
```

Enviar `agentId: null` para desasignar.

## Ejecutar Tarea

```http
POST /api/tasks/{id}/execute
Content-Type: application/json
```

### Body

```json
{
  "force": false
}
```

| Campo | Descripcion |
|---|---|
| `force` | Forzar ejecucion aunque ya este en progreso |

### Validaciones

- La tarea debe tener un agente asignado
- El agente debe estar activo
- No debe exceder el limite de concurrencia (a menos que `force: true`)

### Response

```json
{
  "success": true,
  "taskId": "VSHitgxS1ug8",
  "agentId": "ZoIhnCQgrgfO",
  "queued": false,
  "started": true
}
```
