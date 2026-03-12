# API: Jira

## Conectar

```http
POST /api/jira/connect
Content-Type: application/json
```

### Body

```json
{
  "baseUrl": "https://tu-dominio.atlassian.net",
  "email": "tu-email@company.com",
  "apiToken": "ATATT3xFfGF0..."
}
```

### Response (exito)

```json
{
  "ok": true,
  "user": "tu-email@company.com"
}
```

### Response (error)

```json
{
  "ok": false,
  "error": "Authentication failed"
}
```

Las credenciales se cifran y almacenan en la DB para uso posterior.

## Obtener Epic

```http
GET /api/jira/epics?key=PROJ-100
```

### Response

```json
{
  "epic": {
    "key": "PROJ-100",
    "summary": "User Authentication",
    "description": "Implement full auth flow..."
  },
  "children": [
    {
      "key": "PROJ-101",
      "summary": "Login page",
      "priority": "High",
      "status": "To Do",
      "labels": ["frontend"]
    }
  ]
}
```

## Importar Tareas

```http
POST /api/jira/import
Content-Type: application/json
```

### Modos

#### Por Epic

```json
{
  "mode": "epic",
  "projectId": "605eeebn3nHY",
  "epicKey": "PROJ-100"
}
```

#### Por Label

```json
{
  "mode": "label",
  "projectId": "605eeebn3nHY",
  "label": "Claude"
}
```

#### Mis Tareas

```json
{
  "mode": "my_issues",
  "projectId": "605eeebn3nHY"
}
```

#### JQL

```json
{
  "mode": "jql",
  "projectId": "605eeebn3nHY",
  "jql": "project = PROJ AND status = 'To Do' AND type = Story"
}
```

### Response

```json
{
  "imported": 5,
  "skipped": 2,
  "keys": ["PROJ-101", "PROJ-102", "PROJ-103", "PROJ-104", "PROJ-105"]
}
```

`skipped` indica tareas que ya existian en Claude Squad (por clave Jira duplicada).
