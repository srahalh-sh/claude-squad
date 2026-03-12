---
layout: home

hero:
  name: Claude Squad
  text: Tu equipo de desarrollo con IA
  tagline: Dashboard de gestion de tareas con agentes autonomos que trabajan como un equipo real de desarrollo
  image:
    src: /logo.svg
    alt: Claude Squad
  actions:
    - theme: brand
      text: Inicio Rapido
      link: /guide/getting-started
    - theme: alt
      text: Ver Arquitectura
      link: /architecture/overview
    - theme: alt
      text: API Reference
      link: /api/overview

features:
  - icon: 📋
    title: Board Kanban
    details: Arrastra tareas entre columnas (To Do, In Progress, In Review, Done). Creacion rapida, prioridades, etiquetas y asignacion de agentes.
  - icon: 🤖
    title: Agentes Autonomos
    details: 4 agentes pre-configurados (Team Lead, Designer, Frontend Dev, QA). Totalmente personalizables desde la UI con modelo, permisos y presupuesto.
  - icon: 💬
    title: Chat en Tiempo Real
    details: Chat individual y grupal con agentes via SSE. Autocomplete de comandos (/ask, /review) y menciones (@agent).
  - icon: ⚡
    title: Ejecucion Autonoma
    details: Al mover una tarea a "In Progress", el agente asignado ejecuta autonomamente usando Claude Code CLI en un worktree aislado.
  - icon: 🔗
    title: Integraciones
    details: Jira (importar epicas/tareas), GitHub (crear PRs automaticamente), Claude Code CLI como motor de ejecucion.
  - icon: 🧠
    title: Memoria Persistente
    details: Los agentes aprenden patrones del repositorio, convenciones y soluciones previas para mejorar con el tiempo.
  - icon: 🔧
    title: MCP & Tools
    details: Soporte completo para Model Context Protocol. Configura herramientas MCP por agente para extender sus capacidades.
  - icon: 📊
    title: Metricas y Panel
    details: Dashboard con distribucion de tareas, estado de agentes, tasa de completado y overview del equipo.
---

## Flujo de Trabajo

```
1. Importa tareas desde Jira o crealas manualmente
2. Asigna un agente a cada tarea
3. Arrastra a "In Progress" → el agente ejecuta autonomamente
4. El agente trabaja en un worktree aislado
5. Al completar, la tarea pasa a "In Review"
6. Revision y creacion automatica de PR en GitHub
```

## Inicio Rapido

```bash
# Clonar e instalar
git clone https://github.com/tu-usuario/claude-squad.git
cd claude-squad
pnpm install

# Iniciar
pnpm dev
# Abrir http://localhost:3000
```

## Requisitos Previos

- **Node.js** >= 18
- **pnpm** >= 8
- **Claude Code CLI** autenticado (`claude auth`)
- **GitHub CLI** (`gh auth login`) - opcional, para crear PRs
- **Git** >= 2.20 (soporte de worktrees)
