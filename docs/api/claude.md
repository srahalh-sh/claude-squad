# API: Claude Sessions

## Estado del CLI

```http
GET /api/claude/status
```

### Response

```json
{
  "isAuthenticated": true,
  "version": "2.1.63",
  "error": null
}
```

## Ejecutar Sesion

```http
POST /api/claude/execute
Content-Type: application/json
```

### Body

```json
{
  "taskId": "VSHitgxS1ug8",
  "agentId": "ZoIhnCQgrgfO",
  "prompt": "Implement the login page component",
  "worktreePath": "/path/to/worktree"
}
```

### Response

```json
{
  "sessionId": "session-abc123",
  "processId": 12345
}
```

## Stream de Eventos

```http
GET /api/claude/stream?sessionId={sessionId}
Accept: text/event-stream
```

Abre conexion SSE con eventos del CLI en tiempo real.

### Tipos de Evento

```
data: {"type":"assistant","content":"I'll start by reading the existing code..."}

data: {"type":"tool_use","tool":"Read","input":{"file_path":"src/app/login/page.tsx"}}

data: {"type":"tool_result","tool":"Read","output":"...file contents..."}

data: {"type":"result","content":"Login page implemented successfully","cost":0.045}
```

## Estado de Sesion

```http
GET /api/claude/sessions/{id}
```

### Response

```json
{
  "session": {
    "id": "session-abc123",
    "agentId": "ZoIhnCQgrgfO",
    "taskId": "VSHitgxS1ug8",
    "status": "running",
    "worktreePath": "/path/to/worktree",
    "startedAt": 1773232350000,
    "endedAt": null,
    "errorMessage": null
  },
  "isActive": true
}
```

## Detener Sesion

```http
DELETE /api/claude/sessions/{id}
```

Envia SIGTERM al proceso del CLI y actualiza el estado a `stopped`.

```json
{
  "success": true
}
```
