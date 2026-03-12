# API: Chat

## Listar Rooms

```http
GET /api/chat/rooms?participantId={id}&taskId={id}
```

### Query Parameters

| Param | Tipo | Descripcion |
|---|---|---|
| `participantId` | string | Filtrar rooms donde participa este ID |
| `taskId` | string | Filtrar rooms asociadas a una tarea |

### Response

```json
[
  {
    "id": "KlG20CPQMCa3",
    "name": "Frontend Dev Chat",
    "type": "individual",
    "participantIds": ["ZoIhnCQgrgfO", "user"],
    "taskId": null,
    "isArchived": false,
    "createdAt": 1773232342938
  }
]
```

## Crear Room

```http
POST /api/chat/rooms
Content-Type: application/json
```

### Body

```json
{
  "name": "Frontend Team",
  "type": "group",
  "participantIds": ["agent-1", "agent-2", "user"],
  "taskId": null
}
```

| Campo | Tipo | Requerido |
|---|---|---|
| `name` | string | Si |
| `type` | `individual\|group\|task` | Si |
| `participantIds` | string[] | Si |
| `taskId` | string | No |

## Listar Mensajes

```http
GET /api/chat/rooms/{roomId}/messages?limit=50&offset=0
```

Devuelve mensajes en orden cronologico (mas antiguos primero).

### Response

```json
[
  {
    "id": "ercHJ6KPE4RH",
    "chatRoomId": "KlG20CPQMCa3",
    "senderId": "user",
    "senderType": "user",
    "content": "Hey, can you implement the login page?",
    "messageType": "text",
    "metadata": null,
    "replyToId": null,
    "createdAt": 1773232349043
  }
]
```

## Enviar Mensaje

```http
POST /api/chat/rooms/{roomId}/messages
Content-Type: application/json
```

### Body

```json
{
  "content": "Working on the login page now...",
  "senderId": "ZoIhnCQgrgfO",
  "senderType": "agent",
  "messageType": "text",
  "metadata": null,
  "replyToId": null
}
```

| Campo | Tipo | Requerido |
|---|---|---|
| `content` | string | Si |
| `senderId` | string | Si |
| `senderType` | `user\|agent\|system` | Si |
| `messageType` | `text\|code\|tool_use\|status\|review\|error\|system` | No (default: `text`) |
| `metadata` | object | No |
| `replyToId` | string | No |

## Stream SSE

```http
GET /api/chat/stream?roomId={roomId}
Accept: text/event-stream
```

Abre una conexion SSE para recibir mensajes en tiempo real. Incluye heartbeat cada 15 segundos.

### Eventos

```
data: {"id":"msg-1","content":"Hello","senderId":"agent-1",...}

data: {"id":"msg-2","content":"Working on it","senderId":"agent-1",...}
```
