# Streaming & Eventos

Claude Squad usa un patron **event-driven** para comunicacion entre componentes, con SSE para streaming al cliente.

## EventBus

Singleton central que conecta backend y frontend via eventos.

```typescript
import { eventBus, EVENTS } from '@/lib/events';

// Emitir evento
eventBus.emit(EVENTS.claudeStream('session-1'), { type: 'assistant', content: '...' });

// Escuchar evento
const unsubscribe = eventBus.on(EVENTS.taskUpdate('task-1'), (data) => {
  console.log('Task updated:', data);
});

// Cleanup
unsubscribe();
```

### Eventos Disponibles

| Evento | Patron | Descripcion |
|---|---|---|
| `claude:stream:{sessionId}` | `EVENTS.claudeStream(id)` | Evento de progreso del CLI |
| `claude:done:{sessionId}` | `EVENTS.claudeDone(id)` | Fin de ejecucion |
| `task:update:{taskId}` | `EVENTS.taskUpdate(id)` | Cambio de estado de tarea |
| `chat:message:{roomId}` | `EVENTS.chatMessage(id)` | Nuevo mensaje en room |
| `agent:status:{agentId}` | `EVENTS.agentStatus(id)` | Cambio de estado de agente |

## Server-Sent Events (SSE)

### Claude Stream

```
GET /api/claude/stream?sessionId=xxx
```

Envia eventos del CLI en tiempo real:

```
data: {"type":"assistant","content":"Reading the codebase..."}

data: {"type":"tool_use","tool":"Glob","input":{"pattern":"**/*.tsx"}}

data: {"type":"tool_result","tool":"Glob","output":["src/App.tsx",...]}

data: {"type":"assistant","content":"I'll implement the login component..."}
```

### Chat Stream

```
GET /api/chat/stream?roomId=xxx
```

Envia mensajes nuevos en una room:

```
data: {"id":"msg-1","senderId":"agent-1","content":"Working on it...","messageType":"text"}
```

Incluye heartbeat cada 15 segundos para mantener la conexion:

```
: heartbeat
```

## Flujo de Datos

```
Claude CLI (stdout)
  │ stream-json lines
  ▼
OutputParser
  │ parse JSON → ClaudeStreamEvent
  ▼
EventBus.emit(claude:stream:{sessionId})
  │
  ├──→ SSE Route (/api/claude/stream)
  │      │ data: JSON\n\n
  │      ▼
  │    EventSource (browser)
  │      │
  │      ▼
  │    useClaudeStream hook
  │      │
  │      ▼
  │    React UI (ChatRoomView)
  │
  └──→ AgentExecutor.monitorSession()
         │ on claude:done
         ▼
       handleSuccess() / handleError()
```

## Reconexion

Ambos `useClaudeStream` y `AgentConsole` implementan reconexion automatica con backoff exponencial:

- Intento 1: 1 segundo
- Intento 2: 2 segundos
- Intento 3: 4 segundos
- Intento 4: 8 segundos
- Intento 5: 16 segundos
- Despues: abandona

## Consolidacion SSE

Hay **una unica conexion SSE** para todos los mensajes de chat (`useNotifications`):

```
→ Conexion SSE unica (/api/chat/stream)
  ├── Lee mensajes de todas las rooms
  ├── Empuja a Zustand via appendMessage()
  └── Maneja notificaciones del usuario
```

Esto elimina la necesidad de multiples EventSource por room, reduciendo overhead y evitando reconnects innecesarios.

## Render Batching (RAF)

El `AgentConsole` usa requestAnimationFrame para buffer eventos:

```
1. Evento SSE → agregar a buffer
2. RAF tick → setState con todo el buffer
3. React re-render unico (cap ~60fps)
```

Esto previene la sobrecarga de renders cuando hay muchos eventos rapido.

## Output Parser

El `OutputParser` procesa la salida del CLI:

1. Recibe chunks de stdout (pueden ser parciales)
2. Bufferiza hasta encontrar `\n`
3. Parsea cada linea como JSON
4. Mapea a tipos `ClaudeStreamEvent`:
   - `assistant` → texto del agente
   - `tool_use` → inicio de uso de herramienta
   - `tool_result` → resultado de herramienta
   - `system` → mensaje del sistema
   - `result` → resultado final con costo
