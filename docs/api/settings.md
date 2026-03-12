# API: Settings

## Obtener Configuracion

```http
GET /api/settings
```

### Response

```json
{
  "theme": "dark",
  "language": "es",
  "maxConcurrentAgents": 3,
  "autoExecuteOnMove": true,
  "autoCreatePR": true,
  "defaultModel": "sonnet",
  "defaultPermissionMode": "dontAsk"
}
```

## Actualizar Configuracion

```http
PATCH /api/settings
Content-Type: application/json
```

### Body

Cualquier subset de configuraciones:

```json
{
  "maxConcurrentAgents": 5,
  "autoCreatePR": false
}
```

### Response

```json
{
  "success": true,
  "settings": { ... }
}
```
