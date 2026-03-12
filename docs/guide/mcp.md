# MCP & Tools

Claude Squad soporta **Model Context Protocol (MCP)** para extender las capacidades de los agentes con herramientas externas.

## Que es MCP?

MCP es un protocolo abierto que permite a Claude conectarse con fuentes de datos y herramientas externas. Cada servidor MCP expone herramientas que Claude puede usar durante la ejecucion.

## Configuracion por Agente

Cada agente puede tener su propio conjunto de servidores MCP. Configuralos en **Agents > Edit > MCP Servers**.

### Formato

```json
[
  {
    "name": "filesystem",
    "command": "npx",
    "args": ["-y", "@anthropic-ai/mcp-server-filesystem", "/path/to/dir"]
  },
  {
    "name": "github",
    "command": "npx",
    "args": ["-y", "@anthropic-ai/mcp-server-github"]
  }
]
```

## MCPBridge

El `MCPBridge` construye configuraciones MCP temporales para cada sesion de agente:

1. Lee la configuracion MCP del agente
2. Combina con la configuracion MCP del usuario (si existe)
3. Genera un archivo JSON temporal
4. Pasa la ruta como `--mcp-config` al CLI
5. Limpia archivos temporales al finalizar

## Tools Built-in

Claude Squad expone sus propias herramientas via MCP que los agentes pueden usar durante la ejecucion:

| Tool | Descripcion |
|---|---|
| `squad_create_task` | Crear una nueva tarea en el board |
| `squad_update_task` | Actualizar estado/datos de una tarea |
| `squad_send_message` | Enviar mensaje a otro agente o al usuario |
| `squad_get_task_context` | Obtener contexto completo de una tarea |
| `squad_save_memory` | Guardar un patron/convencion aprendido |

### Ejemplo de Uso por un Agente

Cuando el Team Lead descompone un epic, puede usar `squad_create_task` para crear subtareas directamente:

```
Team Lead usa squad_create_task:
  title: "Implementar formulario de login"
  description: "Crear componente LoginForm con email/password"
  priority: "high"
  labels: ["frontend", "auth"]
```

## Servidores MCP Populares

| Servidor | Uso |
|---|---|
| `@anthropic-ai/mcp-server-filesystem` | Acceso a archivos fuera del worktree |
| `@anthropic-ai/mcp-server-github` | Operaciones avanzadas de GitHub |
| `@anthropic-ai/mcp-server-postgres` | Consultas a PostgreSQL |
| `@anthropic-ai/mcp-server-slack` | Enviar notificaciones a Slack |

## Herramientas del CLI

Independientemente de MCP, cada agente tiene herramientas del CLI configurables:

| Herramienta | Descripcion |
|---|---|
| `Read` | Leer archivos |
| `Edit` | Editar archivos |
| `Write` | Crear archivos |
| `Glob` | Buscar archivos por patron |
| `Grep` | Buscar contenido en archivos |
| `Bash` | Ejecutar comandos shell |
| `Agent` | Spawnar sub-agentes |
| `WebFetch` | Descargar contenido web |
| `WebSearch` | Buscar en la web |
