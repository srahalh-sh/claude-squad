# Integracion con GitHub

Claude Squad usa **GitHub CLI** (`gh`) para crear PRs automaticamente desde los worktrees de los agentes.

## Configuracion

1. Instala GitHub CLI: `brew install gh`
2. Autentica: `gh auth login`
3. Verifica en **Settings > Integrations** — debe mostrar "Connected" y tu usuario

::: info
No se necesitan tokens adicionales. Claude Squad ejecuta `gh` directamente como subproceso.
:::

## Creacion Automatica de PRs

Cuando una tarea pasa a "Done", el orquestador puede crear un PR automaticamente:

1. El agente completa su trabajo en el worktree
2. Los cambios se commitean en el branch del agente
3. El branch se pushea al remote
4. Se crea un PR via `gh pr create`

### Formato del PR

```markdown
Title: feat: {titulo-de-la-tarea}

Body:
## Task
{titulo-de-la-tarea}

## Description
{descripcion-de-la-tarea}

## Changes
Implemented by Claude Squad agent: {nombre-del-agente}

## Worktree
Branch: agent/{role}/{task-id}-{slug}
```

## GitHubClient API

| Metodo | Descripcion |
|---|---|
| `checkAuth()` | Verifica autenticacion de `gh` |
| `createPR(options)` | Crea un Pull Request |
| `getPRForBranch(owner, repo, branch)` | Busca PR existente para un branch |
| `listOpenPRs(owner, repo)` | Lista PRs abiertos |
| `mergePR(owner, repo, prNumber)` | Merge de un PR |
| `getDefaultBranch(projectPath)` | Obtiene branch por defecto |

## Flujo Completo

```
1. Agente completa tarea en worktree
2. git add -A && git commit
3. git push origin agent/frontend/task-123-login
4. gh pr create --title "feat: login page" --body "..."
5. Tarea se actualiza con:
   - githubPrUrl
   - githubPrNumber
6. Tarea → Done
```

## API

```
GET  /api/github/status
  → { ok: true, user: "tu-usuario" }

POST /api/github/pr
  Body: { owner, repo, branch, title, body, baseBranch? }
  → { url, number }
```

## Sin GitHub

Si no tienes GitHub CLI configurado, Claude Squad funciona normalmente sin crear PRs. Los cambios quedan en el branch local del worktree y puedes crear PRs manualmente.
