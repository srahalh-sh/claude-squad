# Agentes

Los agentes son la pieza central de Claude Squad. Cada agente es una instancia configurable de Claude Code CLI con un rol, personalidad y permisos especificos.

## Agentes Pre-configurados

Claude Squad viene con 4 agentes listos para usar:

### 👑 Team Lead (Opus)

- **Rol**: Orquestacion y liderazgo
- **Modelo**: claude-opus-4-5
- **Presupuesto**: $5/sesion
- **Capacidades**: orchestrate, decompose, assign, review, communicate
- **Funcion**: Descompone epicas en subtareas, asigna trabajo, revisa resultados

### 🎨 Designer (Sonnet)

- **Rol**: Diseno UI/UX
- **Modelo**: claude-sonnet-4-5
- **Presupuesto**: $3/sesion
- **Capacidades**: design, implement, review
- **Funcion**: Componentes visuales, accesibilidad, responsive design

### ⚛️ Frontend Dev (Sonnet)

- **Rol**: Desarrollo frontend
- **Modelo**: claude-sonnet-4-5
- **Presupuesto**: $3/sesion
- **Capacidades**: implement, refactor, test, debug
- **Funcion**: Features, hooks, stores, integraciones API

### 🔍 QA Engineer (Sonnet)

- **Rol**: Calidad y testing
- **Modelo**: claude-sonnet-4-5
- **Presupuesto**: $2/sesion
- **Capacidades**: test, review, debug
- **Funcion**: Code review, tests, validacion de criterios

## Gestionar Agentes

Ve a la pagina **Agents** para ver, crear y editar agentes.

### Crear un Agente

1. Click en **New Agent**
2. Rellena los campos:

| Campo | Descripcion |
|---|---|
| **Name** | Nombre del agente |
| **Role** | `team_lead`, `designer`, `frontend`, `backend`, `qa`, `devops`, `fullstack` |
| **Description** | Descripcion breve del agente |
| **Avatar** | Emoji representativo |
| **Color** | Color de acento (10 presets disponibles) |
| **System Prompt** | Instrucciones base que definen su comportamiento |
| **Model** | `opus`, `sonnet`, `haiku` |
| **Permission Mode** | `default`, `dontAsk`, `acceptEdits`, `bypassPermissions`, `plan` |
| **Max Budget** | Limite de gasto en USD por sesion |
| **Capabilities** | Checkboxes de 12 capacidades |
| **Allowed Tools** | Multi-select de herramientas del CLI |

### Editar un Agente

Click en la tarjeta de un agente para abrir el editor. Los agentes built-in pueden editarse pero no eliminarse.

### Permission Modes

| Modo | Descripcion |
|---|---|
| `default` | Pide permiso para acciones peligrosas |
| `dontAsk` | No pide confirmaciones (recomendado para agentes) |
| `acceptEdits` | Acepta ediciones automaticamente |
| `bypassPermissions` | Sin restricciones |
| `plan` | Solo planifica, no ejecuta |

## Capacidades

Las capacidades definen que puede hacer un agente:

| Capacidad | Descripcion |
|---|---|
| `implement` | Escribir codigo nuevo |
| `refactor` | Refactorizar codigo existente |
| `test` | Escribir y ejecutar tests |
| `debug` | Depurar errores |
| `review` | Revisar codigo de otros agentes |
| `design` | Disenar componentes UI |
| `orchestrate` | Coordinar otros agentes |
| `decompose` | Descomponer tareas grandes |
| `assign` | Asignar tareas a otros agentes |
| `communicate` | Comunicarse con otros agentes |
| `deploy` | Desplegar cambios |
| `document` | Escribir documentacion |

## Ciclo de Vida

```
Idle → Assigned → Running → Completed
                     ↓
                   Error → Idle
```

- **Idle**: Sin tareas activas
- **Running**: Ejecutando una tarea (Claude CLI spawned)
- **Error**: La ejecucion fallo
