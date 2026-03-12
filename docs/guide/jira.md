# Integracion con Jira

Claude Squad puede importar tareas desde Jira y sincronizar estados.

## Configuracion

1. Ve a **Settings > Integrations**
2. En la seccion Jira, introduce:
   - **URL base**: `https://tu-dominio.atlassian.net`
   - **Email**: Tu email de Atlassian
   - **API Token**: Genera en [Atlassian API tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
3. Click en **Connect to Jira**
4. Deberia mostrar "Connected as: tu-email"

::: info Seguridad
Las credenciales se cifran con AES-256-GCM antes de almacenarse en la DB.
:::

## Importar Tareas

Desde el board Kanban, click en **Import from Jira**. Hay 4 modos:

### Por Epic

Importa un epic completo con todos sus hijos:

1. Selecciona la tab **Epic**
2. Introduce la clave del epic: `PROJ-100`
3. Click en **Import Epic**

Se importa el epic y todas las subtareas como tareas individuales.

### Por Label

Importa todas las tareas con una etiqueta especifica:

1. Selecciona la tab **Label**
2. Introduce el nombre de la etiqueta (default: "Claude")
3. Click en **Import by Label**

::: tip Tip
Usa una etiqueta como "Claude" o "AI" en Jira para marcar tareas que quieras importar a Claude Squad.
:::

### Mis Tareas

Importa todas las tareas asignadas a ti:

1. Selecciona la tab **My Tasks**
2. Click en **Import My Tasks**

### JQL Personalizado

Para queries avanzados:

1. Selecciona la tab **JQL**
2. Escribe tu query JQL:
   ```
   project = "PROJ" AND status = "To Do" AND type = Story
   ```
3. Click en **Import by JQL**

## Resultados

Despues de importar, se muestra:
- **Imported**: Numero de tareas nuevas importadas
- **Skipped**: Tareas que ya existian (por clave Jira)
- **Keys**: Lista de claves importadas

## Mapeo de Campos

| Campo Jira | Campo Claude Squad |
|---|---|
| Summary | title |
| Description (ADF → texto) | description |
| Issue Key | jiraKey |
| Priority | priority (mapeo: Highest→critical, High→high, Medium→medium, Low→low) |
| Labels | labels |

## API

```
POST /api/jira/connect
  Body: { baseUrl, email, apiToken }
  → { ok: true, user: "email" }

GET  /api/jira/epics?key=PROJ-100
  → { epic, children: [...] }

POST /api/jira/import
  Body: { mode: "epic"|"label"|"jql"|"my_issues", projectId, ... }
  → { imported: 5, skipped: 2, keys: ["PROJ-101", ...] }
```
