# Agentes Personalizados

Claude Squad es completamente extensible. Puedes crear nuevos agentes desde la UI o definirlos en codigo.

## Crear desde la UI

1. Ve a **Agents**
2. Click en **New Agent**
3. Configura todos los parametros
4. Click en **Create Agent**

El agente estara disponible inmediatamente para asignar a tareas.

## Definir en Codigo

Para agentes que quieras compartir o versionar, definelos en `data/default-agents.ts`:

```typescript
import type { AgentRole, AgentModel, AgentCapability } from '@/types/agent';

export interface DefaultAgentProfile {
  name: string;
  role: AgentRole;
  description: string;
  systemPrompt: string;
  avatar: string;
  color: string;
  model: AgentModel;
  capabilities: AgentCapability[];
  allowedTools: string[];
  mcpServers: Array<{ name: string; command: string; args: string[] }>;
  permissionMode: string;
  maxBudgetUsd: number;
}

export const DEFAULT_AGENTS: DefaultAgentProfile[] = [
  {
    name: 'Backend Dev',
    role: 'backend',
    description: 'API development, database, server-side logic',
    systemPrompt: `You are the Backend Developer...`,
    avatar: '🔧',
    color: '#10B981',
    model: 'sonnet',
    capabilities: ['implement', 'refactor', 'test', 'debug'],
    allowedTools: ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash'],
    mcpServers: [],
    permissionMode: 'dontAsk',
    maxBudgetUsd: 3,
  },
  // ... mas agentes
];
```

Los agentes definidos en codigo se crean automaticamente al inicializar la app y se marcan como `isBuiltIn` (no se pueden eliminar desde la UI).

## Roles Disponibles

| Rol | Slug | Descripcion |
|---|---|---|
| Team Lead | `team_lead` | Orquestacion y liderazgo |
| Designer | `designer` | UI/UX y componentes visuales |
| Frontend | `frontend` | Desarrollo frontend |
| Backend | `backend` | Desarrollo backend |
| QA | `qa` | Testing y calidad |
| DevOps | `devops` | Infraestructura y despliegue |
| Fullstack | `fullstack` | Desarrollo full-stack |

## Tips para System Prompts

Un buen system prompt para un agente incluye:

1. **Identidad**: "You are the Backend Developer of the team"
2. **Responsabilidades**: Lista clara de lo que debe hacer
3. **Restricciones**: Lo que NO debe hacer
4. **Estilo de comunicacion**: Como debe reportar progreso
5. **Contexto del proyecto**: Tecnologias y patrones a seguir

### Ejemplo: DevOps Agent

```
You are the DevOps Engineer of the development squad. Your responsibilities:
- Configure CI/CD pipelines (GitHub Actions)
- Set up Docker containers and docker-compose files
- Manage environment configuration and secrets
- Monitor deployment health and fix infrastructure issues
- Optimize build times and deployment speed

You have access to Bash for running system commands.
Always test configurations before committing.
Follow the principle of least privilege for permissions.

Communication style: Concise, technical, with command outputs as evidence.
```

## Ejemplo: Agente de Documentacion

```typescript
{
  name: 'Docs Writer',
  role: 'fullstack',  // o crear un rol custom
  description: 'Writes and maintains project documentation',
  systemPrompt: `You are the Documentation Writer...`,
  avatar: '📝',
  color: '#6366F1',
  model: 'haiku',  // haiku es suficiente para docs
  capabilities: ['document', 'review'],
  allowedTools: ['Read', 'Write', 'Glob', 'Grep'],
  permissionMode: 'dontAsk',
  maxBudgetUsd: 1,
}
```

## Limites y Presupuesto

Cada agente tiene un `maxBudgetUsd` que limita el gasto por sesion de Claude CLI. Recomendaciones:

| Tipo de Agente | Presupuesto Sugerido |
|---|---|
| Team Lead (Opus) | $5 |
| Developers (Sonnet) | $3 |
| QA (Sonnet) | $2 |
| Docs (Haiku) | $1 |
