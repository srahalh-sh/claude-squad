# Configuracion

Toda la configuracion de Claude Squad se gestiona desde la UI en la seccion **Settings**.

## Repositorios

Ve a **Settings > Repository** para gestionar los repositorios locales.

### Anadir un Proyecto

1. **Nombre del proyecto**: Un nombre descriptivo
2. **Ruta**: La ruta absoluta al repositorio git local

```
/Users/tu-usuario/proyectos/mi-aplicacion
```

::: warning Importante
La ruta debe ser un repositorio git valido. Los agentes crearan worktrees dentro de este repo.
:::

### Proyecto Activo

Solo un proyecto puede estar activo a la vez. El board Kanban muestra las tareas del proyecto activo.

## Integraciones

Ve a **Settings > Integrations** para configurar servicios externos.

### Claude Code CLI

**Requisito obligatorio** para la ejecucion de agentes.

1. Instala: `npm install -g @anthropic-ai/claude-code`
2. Autentica: `claude auth`
3. Verifica en Settings > Integrations — debe mostrar "Connected"

### Jira

Para importar tareas desde Jira:

1. **URL base**: `https://tu-dominio.atlassian.net`
2. **Email**: Tu email de Atlassian
3. **API Token**: Genera uno en [id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)

Las credenciales se almacenan cifradas con AES-256-GCM.

### GitHub

Para la creacion automatica de PRs:

1. Instala GitHub CLI: `brew install gh`
2. Autentica: `gh auth login`
3. Verifica en Settings > Integrations

No se necesitan tokens adicionales — Claude Squad usa el CLI de GitHub directamente.

## Configuracion de Agentes

Cada agente tiene ajustes individuales en **Agents > Edit**:

| Parametro | Descripcion | Default |
|---|---|---|
| **Model** | Claude model (opus/sonnet/haiku) | sonnet |
| **Permission Mode** | Nivel de permisos del CLI | dontAsk |
| **Max Budget** | Limite de gasto por sesion (USD) | $3 |
| **System Prompt** | Instrucciones base del agente | Incluido |
| **Allowed Tools** | Herramientas permitidas | Read, Edit, Write, Glob, Grep, Bash |
| **Capabilities** | Capacidades habilitadas | Segun rol |

Ver [Agentes](/guide/agents) para mas detalle.
