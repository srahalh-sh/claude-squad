# Que es Claude Squad?

Claude Squad es una aplicacion local que simula un **equipo completo de desarrollo con agentes de IA**. Cada agente tiene un rol especializado (Team Lead, Designer, Frontend Dev, QA) y puede ejecutar tareas de forma autonoma usando **Claude Code CLI** como motor de ejecucion.

## Concepto

Imagina un board de Jira donde, en lugar de asignar tareas a personas, las asignas a agentes de IA que:

- **Entienden el contexto** del repositorio y las tareas anteriores
- **Trabajan en aislamiento** usando git worktrees
- **Se comunican entre si** a traves de un sistema de chat
- **Aprenden patrones** del codigo existente
- **Crean PRs** automaticamente al completar su trabajo

## Que NO es Claude Squad

- **No es un SaaS** — es una app local que conecta con tus repos locales
- **No reemplaza a tu equipo** — es una herramienta para acelerar el desarrollo
- **No es un wrapper de ChatGPT** — usa Claude Code CLI con ejecucion real de codigo

## Componentes Principales

| Componente | Descripcion |
|---|---|
| **Board Kanban** | Gestion visual de tareas con drag & drop |
| **Sistema de Agentes** | Agentes personalizables con roles y capacidades |
| **Chat** | Comunicacion individual y grupal con agentes |
| **Orquestador** | Pipeline de ejecucion autonoma con control de concurrencia |
| **Memoria** | Almacen de patrones y convenciones aprendidos |
| **Integraciones** | Jira, GitHub, Claude Code CLI, MCP |

## Agentes Pre-configurados

| Agente | Modelo | Rol |
|---|---|---|
| 👑 Team Lead | Opus | Descompone epicas, asigna tareas, revisa trabajo |
| 🎨 Designer | Sonnet | UI/UX, componentes, accesibilidad |
| ⚛️ Frontend Dev | Sonnet | Implementa features, hooks, integraciones |
| 🔍 QA Engineer | Sonnet | Tests, code review, validacion |

Todos los agentes son **extensibles y personalizables** desde la UI.
