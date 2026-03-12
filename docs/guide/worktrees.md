# Git Worktrees

Claude Squad usa **git worktrees** para aislar el trabajo de cada agente. Cada tarea en ejecucion tiene su propio directorio y branch.

## Que es un Worktree?

Un worktree de git es un checkout adicional del mismo repositorio en un directorio diferente. Permite tener multiples branches "checked out" simultaneamente sin clonar el repo.

## Convencion de Nombres

### Branches

```
agent/{role}/{task-id}-{slug}
```

Ejemplo:
```
agent/frontend/abc123-implementar-login
agent/qa/def456-review-login
```

### Directorios

Los worktrees se crean dentro del directorio del proyecto:
```
/tu-repo/.worktrees/agent-frontend-abc123/
```

## Ciclo de Vida

```
1. Tarea → In Progress
2. WorktreeManager.createWorktree()
   - Crea branch desde HEAD
   - Crea directorio de worktree
   - Registra en DB
3. Agente trabaja en el worktree
4. Al completar:
   - WorktreeManager.commitChanges()
   - WorktreeManager.pushBranch()  (si GitHub configurado)
5. Cleanup (manual o automatico)
```

## API del WorktreeManager

| Metodo | Descripcion |
|---|---|
| `createWorktree(projectPath, role, taskId, title)` | Crea worktree y branch |
| `removeWorktree(worktreePath)` | Elimina worktree y branch |
| `listWorktrees(projectPath)` | Lista worktrees activos |
| `getWorktreeDiff(worktreePath)` | Obtiene diff de cambios |
| `hasChanges(worktreePath)` | Verifica si hay cambios sin commit |
| `commitChanges(worktreePath, message, author)` | Commit de todos los cambios |
| `pushBranch(worktreePath, remote)` | Push del branch al remote |

## Trabajo Paralelo

Los worktrees permiten que multiples agentes trabajen simultaneamente sin conflictos:

```
Repo principal (main)
├── .worktrees/agent-frontend-task1/  (branch: agent/frontend/task1-login)
├── .worktrees/agent-designer-task2/  (branch: agent/designer/task2-navbar)
└── .worktrees/agent-qa-task3/        (branch: agent/qa/task3-review)
```

## Endpoints API

```
GET  /api/worktree              # Listar worktrees
POST /api/worktree              # Crear worktree
     Body: { projectPath, role, taskId, title }
```

## Limpieza

Los worktrees se pueden limpiar manualmente:

```bash
# Listar worktrees
git worktree list

# Eliminar un worktree
git worktree remove .worktrees/agent-frontend-task1/

# Limpiar worktrees rotos
git worktree prune
```
