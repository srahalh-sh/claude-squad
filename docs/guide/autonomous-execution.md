# Ejecucion Autonoma

La ejecucion autonoma es el corazon de Claude Squad. Cuando una tarea se mueve a "In Progress", el agente asignado trabaja de forma independiente.

## Pipeline de Ejecucion

```
1. Task → In Progress
2. AgentOrchestrator.startExecution()
3. AgentExecutor.execute()
   3a. Crear git worktree
   3b. Registrar sesion en DB
   3c. Construir prompt con contexto
   3d. Spawn Claude Code CLI
   3e. Monitorear ejecucion
4. Al completar:
   4a. Commit de cambios
   4b. Task → In Review
   4c. Guardar memoria
5. (Opcional) Trigger code review por QA
6. (Opcional) Crear PR en GitHub
```

## Trigger Automatico

Al mover una tarea a la columna **In Progress** (via drag & drop o API):

1. El board store detecta el cambio de columna
2. Llama a `POST /api/tasks/{id}/execute`
3. El orquestador valida:
   - La tarea tiene un agente asignado
   - El agente esta activo
   - No se excede el limite de concurrencia
4. Si todo es valido, inicia la ejecucion

::: warning Agente requerido
Si mueves una tarea sin agente asignado a "In Progress", la ejecucion no se dispara. Asigna un agente primero.
:::

## Control de Concurrencia

El orquestador limita las ejecuciones simultaneas (default: 3 agentes a la vez). Si se excede el limite, las tareas se encolan y se ejecutan cuando haya capacidad.

```
maxConcurrentAgents = 3

Tarea 1 → Ejecutando ✓
Tarea 2 → Ejecutando ✓
Tarea 3 → Ejecutando ✓
Tarea 4 → En cola... (espera)
```

## Construccion del Prompt

El `AgentExecutor.buildPrompt()` construye un prompt completo con:

1. **Titulo y descripcion** de la tarea
2. **Acceptance criteria** (extraidos automaticamente de la descripcion)
3. **Contexto relevante** de la memoria del agente
4. **Directorio de trabajo** (path del worktree)
5. **Instrucciones** de implementacion y commit

## Worktree Aislado

Cada ejecucion crea un **git worktree** aislado:

```
Branch: agent/frontend/task-123-implementar-login
Path:   /tu-repo/.worktrees/agent-frontend-task-123/
```

Esto permite:
- Multiples agentes trabajando en paralelo sin conflictos
- El repo principal queda intacto
- Cada tarea tiene su propio branch

Ver [Worktrees](/guide/worktrees) para mas detalle.

## Monitoreo

La ejecucion se monitorea via el **event bus**:

- `claude:stream:{sessionId}` — Eventos de progreso
- `claude:done:{sessionId}` — Fin de ejecucion (exito o error)

Puedes ver el progreso en:
- El **Chat panel** del agente
- El **SSE stream** via API

## Manejo de Errores

Si la ejecucion falla:

1. Se actualiza la sesion del agente como `failed`
2. La tarea se marca como `failed`
3. Se emite un evento de error
4. El agente vuelve al estado `idle`

Los errores comunes incluyen:
- Claude CLI no autenticado
- Worktree no se pudo crear
- Proceso excedio el presupuesto
- Error de red o timeout
