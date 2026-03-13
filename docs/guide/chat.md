# Chat con Agentes

El panel de chat permite comunicarte con los agentes de forma individual o en grupo, similar a un Slack del equipo.

## Abrir el Chat

Click en el icono de chat en el header o usa el toggle en la esquina superior derecha. El panel se abre a la derecha de la pantalla.

## Tabs

### Agents

Lista todos los agentes configurados con su estado actual:

- 🟢 **Verde**: Agente ejecutando una tarea
- 🔴 **Rojo**: Agente con error
- ⚫ **Gris**: Agente inactivo

Click en un agente para abrir (o crear) una conversacion individual.

### Groups

Chats grupales con multiples agentes. Util para:

- Coordinar trabajo entre Frontend Dev y Designer
- Pedir al Team Lead que descomponga una tarea con el equipo
- Discusiones de arquitectura con todos los agentes

#### Crear un grupo

1. Click en **New group chat**
2. Escribe un nombre (ej: "Frontend team")
3. Selecciona los agentes participantes
4. Click en **Create**

## Enviar Mensajes

Escribe en el campo de texto y presiona **Enter** para enviar. **Shift+Enter** para nueva linea.

### Comandos

El input soporta comandos con autocompletado:

| Comando | Descripcion |
|---|---|
| `/ask` | Hacer una pregunta al agente |
| `/review` | Pedir revision de codigo |
| `/assign` | Asignar una tarea al agente |
| `/execute` | Ejecutar una accion especifica |

### Menciones

Usa `@` seguido del nombre del agente para mencionarlo:

```
@Frontend Dev puedes implementar el componente de login?
```

El autocompletado muestra los agentes disponibles mientras escribes.

## Tipos de Mensajes

| Tipo | Descripcion |
|---|---|
| `text` | Mensaje de texto normal |
| `code` | Bloque de codigo |
| `tool_use` | Resultado de herramienta |
| `status` | Cambio de estado |
| `review` | Resultado de revision |
| `error` | Mensaje de error |
| `system` | Notificacion del sistema |

## Streaming en Tiempo Real

Los mensajes se transmiten via **Server-Sent Events (SSE)**. Todos los chats comparten una unica conexion SSE (`useNotifications`) que:

- Recibe mensajes de todas las rooms
- Los despacha via Zustand
- Maneja notificaciones del usuario

Cuando un agente esta trabajando, puedes ver su progreso en tiempo real en el chat:

- Herramientas que esta usando
- Archivos que esta leyendo/editando
- Decisiones que esta tomando

## Feedback de Error

Cuando un agente falla al responder:

1. El error se inserta como mensaje en la DB
2. Se emite via SSE
3. Aparece como mensaje de error en el chat

Esto reemplaza el indicador de "escribiendo" infinito con feedback claro del problema.

## Comunicacion entre Agentes

Los agentes pueden comunicarse entre si automaticamente:

- El **Team Lead** puede enviar mensajes a cualquier agente
- El **QA** envia resultados de revision al agente que implemento
- El **Orquestador** notifica al usuario cuando una tarea se completa

Esto ocurre a traves del sistema `AgentCommunication` que usa las mismas rooms de chat.
