# API Reference

Claude Squad expone una API REST interna via Next.js API Routes. Todas las rutas estan bajo `/api/`.

## Base URL

```
http://localhost:3000/api
```

## Formato

- **Request**: `Content-Type: application/json`
- **Response**: JSON
- **Streaming**: `text/event-stream` (SSE) para endpoints de stream

## Endpoints

### Core

| Metodo | Ruta | Descripcion |
|---|---|---|
| POST | `/api/init` | Inicializar DB y seed agents |
| GET/PATCH | `/api/settings` | Configuracion de la app |

### Projects

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/api/projects` | Listar proyectos |
| POST | `/api/projects` | Crear proyecto |

### Tasks

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/api/tasks?projectId=xxx` | Listar tareas |
| POST | `/api/tasks` | Crear tarea |
| GET | `/api/tasks/{id}` | Obtener tarea |
| PATCH | `/api/tasks/{id}` | Actualizar tarea |
| DELETE | `/api/tasks/{id}` | Eliminar tarea |
| POST | `/api/tasks/{id}/assign` | Asignar agente |
| POST | `/api/tasks/{id}/execute` | Ejecutar tarea |

### Agents

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/api/agents` | Listar agentes |
| POST | `/api/agents` | Crear agente |
| GET | `/api/agents/{id}` | Obtener agente |
| PATCH | `/api/agents/{id}` | Actualizar agente |
| DELETE | `/api/agents/{id}` | Eliminar agente (no built-in) |

### Chat

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/api/chat/rooms` | Listar rooms |
| POST | `/api/chat/rooms` | Crear room |
| GET | `/api/chat/rooms/{id}` | Obtener room |
| GET | `/api/chat/rooms/{id}/messages` | Listar mensajes |
| POST | `/api/chat/rooms/{id}/messages` | Enviar mensaje |
| GET | `/api/chat/stream?roomId=xxx` | SSE stream |

### Claude Sessions

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/api/claude/status` | Estado del CLI |
| POST | `/api/claude/execute` | Iniciar sesion |
| GET | `/api/claude/stream?sessionId=xxx` | SSE stream |
| GET | `/api/claude/sessions/{id}` | Estado de sesion |
| DELETE | `/api/claude/sessions/{id}` | Detener sesion |

### Integrations

| Metodo | Ruta | Descripcion |
|---|---|---|
| POST | `/api/jira/connect` | Conectar Jira |
| GET | `/api/jira/epics?key=xxx` | Obtener epic |
| POST | `/api/jira/import` | Importar tareas |
| GET | `/api/github/status` | Estado GitHub CLI |
| POST | `/api/github/pr` | Crear PR |

### Memory & Worktree

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/api/memory?projectId=xxx` | Listar memorias |
| POST | `/api/memory` | Crear memoria |
| POST | `/api/memory/search` | Buscar memorias |
| GET | `/api/worktree?projectPath=xxx` | Listar worktrees |
| POST | `/api/worktree` | Crear worktree |

## Errores

Todos los endpoints devuelven errores con formato consistente:

```json
{
  "error": "Descripcion del error"
}
```

Codigos HTTP comunes:
- `400` — Request invalido (campos faltantes)
- `403` — No permitido (ej: eliminar agente built-in)
- `404` — Recurso no encontrado
- `500` — Error interno del servidor
