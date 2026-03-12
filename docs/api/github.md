# API: GitHub

## Estado

```http
GET /api/github/status
```

### Response

```json
{
  "ok": true,
  "user": "tu-usuario-github"
}
```

Si `gh` no esta instalado o autenticado:

```json
{
  "ok": false,
  "error": "gh CLI not authenticated"
}
```

## Crear Pull Request

```http
POST /api/github/pr
Content-Type: application/json
```

### Body

```json
{
  "owner": "tu-usuario",
  "repo": "mi-proyecto",
  "branch": "agent/frontend/task-123-login",
  "title": "feat: Implement login page",
  "body": "## Task\nImplement login page\n\n## Changes\n...",
  "baseBranch": "main"
}
```

| Campo | Tipo | Requerido |
|---|---|---|
| `owner` | string | Si |
| `repo` | string | Si |
| `branch` | string | Si |
| `title` | string | Si |
| `body` | string | No |
| `baseBranch` | string | No (auto-detecta) |

### Response

```json
{
  "url": "https://github.com/tu-usuario/mi-proyecto/pull/42",
  "number": 42
}
```
