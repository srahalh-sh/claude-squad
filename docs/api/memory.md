# API: Memory

## Listar Memorias

```http
GET /api/memory?projectId={projectId}&agentId={agentId}&type={type}
```

### Query Parameters

| Param | Tipo | Requerido |
|---|---|---|
| `projectId` | string | Si |
| `agentId` | string | No |
| `type` | `pattern\|convention\|preference\|learned_fix` | No |

### Response

```json
[
  {
    "id": "3XE60E0HWc3R",
    "agentId": null,
    "projectId": "605eeebn3nHY",
    "type": "convention",
    "key": "code-style",
    "content": "Project uses Tailwind CSS 4 with shadcn/ui base-nova style",
    "context": null,
    "confidence": 0.9,
    "usageCount": 3,
    "lastUsedAt": 1773232400000,
    "createdAt": 1773232350259,
    "updatedAt": 1773232350259
  }
]
```

## Crear Memoria

```http
POST /api/memory
Content-Type: application/json
```

### Body

```json
{
  "projectId": "605eeebn3nHY",
  "agentId": "ZoIhnCQgrgfO",
  "type": "pattern",
  "key": "component-structure",
  "content": "Components use forwardRef and have a displayName",
  "confidence": 0.85
}
```

| Campo | Tipo | Requerido |
|---|---|---|
| `projectId` | string | Si |
| `agentId` | string | No |
| `type` | MemoryType | Si |
| `key` | string | Si |
| `content` | string | Si |
| `confidence` | number (0-1) | No (default: 0.5) |

## Buscar Memorias

```http
POST /api/memory/search
Content-Type: application/json
```

### Body

```json
{
  "projectId": "605eeebn3nHY",
  "agentId": "ZoIhnCQgrgfO",
  "query": "naming conventions",
  "type": "convention",
  "limit": 10
}
```

La busqueda es por coincidencia textual en `key` y `content`.

### Response

```json
[
  {
    "id": "...",
    "type": "convention",
    "key": "file-naming",
    "content": "Use kebab-case for file names",
    "confidence": 0.9
  }
]
```
