# Pipeline de Agentes

El pipeline de agentes es el flujo completo desde que una tarea se activa hasta que se completa.

## Componentes

### AgentOrchestrator

Singleton que coordina todas las ejecuciones. Responsabilidades:

- Recibir triggers de ejecucion
- Controlar concurrencia (max 3 agentes simultaneos)
- Gestionar la cola de tareas pendientes
- Rutear tareas a Review y PR segun el flujo

```typescript
agentOrchestrator.startExecution(taskId, force?)
agentOrchestrator.triggerReview(taskId)
agentOrchestrator.createPR(taskId)
```

### AgentExecutor

Ejecuta el ciclo de vida completo de un agente en una tarea:

```
execute(task, agent, project)
  │
  ├── 1. createWorktree()
  │     Branch: agent/{role}/{task-id}-{slug}
  │
  ├── 2. Record agentSession in DB
  │     Status: running
  │
  ├── 3. Update task
  │     Status: coding, Column: in_progress
  │
  ├── 4. Build prompt
  │     Title + Description + Acceptance Criteria
  │     + Relevant Memories + Working Directory
  │
  ├── 5. Spawn Claude CLI
  │     sessionManager.startSession({
  │       model, systemPrompt, permissionMode,
  │       worktreePath, allowedTools, maxBudget
  │     })
  │
  └── 6. Monitor via EventBus
        claude:done → handleSuccess() or handleError()
```

### handleSuccess()

```
1. Commit uncommitted changes
2. Update agentSession → completed
3. Update task → in_review
4. Save memory entry (learned_fix)
```

### handleError()

```
1. Update agentSession → failed
2. Update task → failed
3. Emit error event
```

### TeamLeadAgent

Agente especial con capacidades de orquestacion:

| Metodo | Descripcion |
|---|---|
| `decomposeEpic(epic)` | Usa Opus para descomponer un epic en subtareas JSON |
| `suggestAssignment(task)` | Scoring de agentes por rol, capabilities y workload |
| `reviewWork(task, diff)` | Code review estructurado con approve/request_changes/reject |

### AgentCommunication

Gestiona mensajes entre agentes:

| Metodo | Descripcion |
|---|---|
| `sendAgentMessage(from, to, content)` | Mensaje directo entre agentes |
| `broadcastToTeam(from, content)` | Mensaje a todos los agentes activos |
| `notifyUser(agent, content)` | Notificacion al usuario |

## Flujo Completo con Review

```
1. Task creada (To Do)
2. Agente asignado
3. Task → In Progress
4. AgentExecutor ejecuta con Frontend Dev
5. Cambios commiteados
6. Task → In Review
7. AgentOrchestrator.triggerReview()
8. QA Engineer ejecuta revision
9. Si aprobado → createPR()
10. PR creado en GitHub
11. Task → Done
```

## Triggers del Kanban

El Kanban ahora esta completamente automatizado. Cuando arrastras una tarea entre columnas:

- **To Do → In Progress**: `agentOrchestrator.onTaskMoved()` inicia la ejecucion del agente asignado
- **In Progress → In Review**: Auto-QA ejecuta revision
- **In Review → Done**: Auto-PR crea el PR en GitHub

Estos triggers son **fire-and-forget** (no bloquean la respuesta API).

## Timeout de Procesos

Cada sesion de Claude CLI tiene un `maxDurationMs` (default 10 min). Cuando se alcanza:

1. SIGTERM al proceso
2. Si no termina en 5 segundos: SIGKILL
3. Status → failed

## Cola de Mensajes de Consola

Cuando un usuario envia un mensaje al agente via consola, se usa un lock por agente para prevenir procesos concurrentes:

- Si agente ya esta procesando: retorna 409 (Conflict)
- Lock se libera automaticamente cuando el proceso cierra
- Esto previene race conditions y garantiza una ejecucion limpia

## Control de Concurrencia

```
Queue: [task-4, task-5, task-6]
Running: {task-1: agent-A, task-2: agent-B, task-3: agent-C}
Max: 3

task-1 completa → dequeue task-4 → ejecutar
```
