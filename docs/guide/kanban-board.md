# Board Kanban

El board es la vista principal de Claude Squad. Muestra las tareas del proyecto activo en 4 columnas.

## Columnas

| Columna | Descripcion | Color |
|---|---|---|
| **To Do** | Tareas pendientes de inicio | Gris |
| **In Progress** | Tareas en ejecucion por un agente | Azul |
| **In Review** | Tareas completadas, pendientes de revision | Ambar |
| **Done** | Tareas finalizadas con PR creado | Verde |

## Crear Tareas

Click en **New Task** en la esquina superior derecha del board.

### Campos

- **Title** (obligatorio): Nombre descriptivo de la tarea
- **Description**: Descripcion detallada. Soporta Markdown
- **Priority**: `low`, `medium`, `high`, `critical`
- **Labels**: Etiquetas separadas por coma (ej: `frontend, auth, bug`)

### Desde Jira

Click en **Import from Jira** para importar tareas. Soporta 4 modos:

| Modo | Descripcion |
|---|---|
| **Epic** | Importar un epic completo por clave (ej: `PROJ-100`) |
| **Label** | Importar tareas por etiqueta Jira |
| **My Tasks** | Importar tareas asignadas a ti |
| **JQL** | Query JQL personalizado |

## Drag & Drop

Arrastra tarjetas entre columnas para cambiar su estado:

- **To Do → In Progress**: Inicia la ejecucion autonoma del agente asignado
- **In Progress → In Review**: Marca como completado
- **In Review → Done**: Finaliza la tarea

::: tip Auto-ejecucion
Al mover una tarea a **In Progress**, si tiene un agente asignado, la ejecucion se inicia automaticamente. El agente crea un worktree, implementa la tarea, y hace commit.
:::

## Asignar Agentes

En cada tarjeta puedes seleccionar que agente trabajara en la tarea. Los agentes disponibles se muestran con su avatar y estado actual.

## Estados Internos

Las tareas tienen estados granulares internos que se mapean a columnas:

| Estado | Columna |
|---|---|
| `todo` | To Do |
| `assigned` | To Do |
| `queued` | In Progress |
| `coding` | In Progress |
| `testing` | In Progress |
| `in_review` | In Review |
| `changes_requested` | In Progress |
| `done` | Done |
| `failed` | To Do |
| `canceled` | Done |
