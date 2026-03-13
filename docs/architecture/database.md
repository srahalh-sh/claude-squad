# Base de Datos

Claude Squad usa **SQLite** con **Drizzle ORM** para persistencia local.

## Ubicacion

```
.claude-squad/data.db
```

Se crea automaticamente con WAL mode, foreign keys, y busy timeout de 5 segundos.

## Esquema

### projects

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| name | TEXT | Nombre del proyecto |
| path | TEXT | Ruta al repositorio |
| jiraProjectKey | TEXT | Clave del proyecto Jira |
| jiraBaseUrl | TEXT | URL base de Jira |
| githubOwner | TEXT | Owner del repo GitHub |
| githubRepo | TEXT | Nombre del repo GitHub |
| createdAt | INTEGER | Timestamp |
| updatedAt | INTEGER | Timestamp |

### agents

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| name | TEXT | Nombre del agente |
| role | TEXT | Rol (team_lead, designer, etc) |
| description | TEXT | Descripcion |
| systemPrompt | TEXT | System prompt completo |
| avatar | TEXT | Emoji |
| color | TEXT | Color hex |
| model | TEXT | opus/sonnet/haiku |
| capabilities | TEXT | JSON array |
| allowedTools | TEXT | JSON array |
| mcpServers | TEXT | JSON array |
| permissionMode | TEXT | Modo de permisos |
| maxBudgetUsd | REAL | Presupuesto maximo |
| isBuiltIn | INTEGER | 1 = no eliminable |
| isActive | INTEGER | 1 = activo |
| createdAt | INTEGER | Timestamp |
| updatedAt | INTEGER | Timestamp |

### tasks

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| projectId | TEXT FK | Proyecto asociado |
| title | TEXT | Titulo |
| description | TEXT | Descripcion |
| status | TEXT | Estado granular |
| column | TEXT | Columna Kanban |
| priority | TEXT | low/medium/high/critical |
| assignedAgentId | TEXT FK | Agente asignado |
| jiraKey | TEXT UNIQUE | Clave Jira |
| jiraSyncedAt | INTEGER | Ultima sync con Jira |
| githubPrUrl | TEXT | URL del PR |
| githubPrNumber | INTEGER | Numero del PR |
| worktreePath | TEXT | Path del worktree |
| worktreeBranch | TEXT | Branch del worktree |
| labels | TEXT | JSON array |
| orderIndex | INTEGER | Orden en columna |
| claudeSessionId | TEXT | Sesion activa |
| createdAt | INTEGER | Timestamp |
| updatedAt | INTEGER | Timestamp |
| completedAt | INTEGER | Timestamp de completado |

### agent_sessions

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| agentId | TEXT FK | Agente |
| taskId | TEXT FK | Tarea |
| claudeSessionId | TEXT | ID de sesion Claude |
| status | TEXT | running/completed/failed/stopped |
| worktreePath | TEXT | Path del worktree |
| startedAt | INTEGER | Timestamp inicio |
| endedAt | INTEGER | Timestamp fin |
| errorMessage | TEXT | Mensaje de error |

### chat_rooms

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| name | TEXT | Nombre de la room |
| type | TEXT | individual/group/task |
| participantIds | TEXT | JSON array de IDs |
| taskId | TEXT FK | Tarea asociada (opcional) |
| isArchived | INTEGER | 1 = archivada |
| createdAt | INTEGER | Timestamp |

### chat_messages

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| chatRoomId | TEXT FK | Room |
| senderId | TEXT | ID del remitente |
| senderType | TEXT | user/agent/system |
| content | TEXT | Contenido |
| messageType | TEXT | text/code/tool_use/etc |
| metadata | TEXT | JSON (opcional) |
| replyToId | TEXT FK | Mensaje padre |
| createdAt | INTEGER | Timestamp |

### memory_entries

| Columna | Tipo | Descripcion |
|---|---|---|
| id | TEXT PK | ID unico |
| agentId | TEXT FK | Agente (opcional) |
| projectId | TEXT FK | Proyecto |
| type | TEXT | pattern/convention/preference/learned_fix |
| key | TEXT | Clave descriptiva |
| content | TEXT | Contenido |
| context | TEXT | Contexto adicional |
| confidence | REAL | Score de confianza (0-1) |
| usageCount | INTEGER | Veces usado |
| lastUsedAt | INTEGER | Ultima vez usado |
| createdAt | INTEGER | Timestamp |
| updatedAt | INTEGER | Timestamp |

### settings y worktrees

Tablas auxiliares para configuracion de app y tracking de worktrees.

## Indices

```sql
CREATE INDEX idx_tasks_project ON tasks(projectId);
CREATE INDEX idx_tasks_column ON tasks(column);
CREATE INDEX idx_tasks_agent ON tasks(assignedAgentId);
CREATE INDEX idx_tasks_jira ON tasks(jiraKey);
CREATE INDEX idx_sessions_agent ON agent_sessions(agentId);
CREATE INDEX idx_sessions_task ON agent_sessions(taskId);
CREATE INDEX idx_messages_room ON chat_messages(chatRoomId);
CREATE INDEX idx_chat_messages_room_created ON chat_messages(chat_room_id, created_at);
CREATE INDEX idx_memory_project ON memory_entries(projectId);
CREATE INDEX idx_memory_agent ON memory_entries(agentId);
```

El indice `idx_chat_messages_room_created` optimiza la paginacion de mensajes por room.
