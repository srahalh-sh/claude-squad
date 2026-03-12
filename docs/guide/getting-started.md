# Inicio Rapido

Esta guia te llevara desde cero hasta tener Claude Squad funcionando con tu primer agente ejecutando una tarea.

## Paso 1: Requisitos

Asegurate de tener instalado:

```bash
# Node.js 18+
node --version

# pnpm
pnpm --version

# Claude Code CLI autenticado
claude --version
claude auth  # si no estas autenticado

# Git 2.20+ (para worktrees)
git --version

# GitHub CLI (opcional, para PRs automaticos)
gh auth status
```

## Paso 2: Instalacion

```bash
git clone https://github.com/tu-usuario/claude-squad.git
cd claude-squad
pnpm install
```

## Paso 3: Iniciar la aplicacion

```bash
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador. La base de datos SQLite se crea automaticamente en `.claude-squad/data.db`.

## Paso 4: Configurar un repositorio

1. Ve a **Settings > Repository**
2. Escribe el nombre de tu proyecto (ej: "mi-app")
3. Escribe la ruta absoluta al repositorio (ej: `/Users/tu/proyectos/mi-app`)
4. Click en **Add Project**
5. Click en **Set Active** para seleccionarlo

## Paso 5: Verificar integraciones

Ve a **Settings > Integrations** y verifica:

- **Claude Code CLI**: Debe mostrar "Connected" con la version
- **GitHub**: Debe mostrar tu usuario si tienes `gh` configurado
- **Jira**: Opcional — configura si quieres importar tareas

## Paso 6: Crear tu primera tarea

1. Ve al **Board** (Dashboard)
2. Click en **New Task**
3. Rellena el titulo: "Crear componente de login"
4. Selecciona prioridad: High
5. Click en **Create Task**

## Paso 7: Asignar un agente

1. En la tarjeta de la tarea, busca el selector de agente
2. Asigna el **Frontend Dev** (⚛️)

## Paso 8: Ejecutar autonomamente

1. Arrastra la tarea a la columna **In Progress**
2. El agente se activa automaticamente
3. Abre el **Chat panel** (icono en el header) para ver al agente trabajar
4. El agente:
   - Crea un git worktree aislado
   - Analiza el repositorio
   - Implementa la tarea
   - Hace commit de los cambios
   - Mueve la tarea a **In Review**

## Paso 9: Revisar y crear PR

Cuando la tarea esta en **In Review**:
- Revisa los cambios en el worktree
- Si todo esta bien, el sistema puede crear un PR automaticamente en GitHub

## Siguiente

- [Agentes](/guide/agents) — Personaliza y crea nuevos agentes
- [Board Kanban](/guide/kanban-board) — Funcionalidades avanzadas del board
- [Integraciones](/guide/jira) — Importa tareas desde Jira
