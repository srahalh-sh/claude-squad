# Memoria de Agentes

Los agentes de Claude Squad tienen **memoria persistente** que les permite aprender patrones del repositorio y mejorar con el tiempo.

## Tipos de Memoria

| Tipo | Descripcion | Ejemplo |
|---|---|---|
| `pattern` | Patron de codigo recurrente | "Los componentes usan forwardRef" |
| `convention` | Convencion del proyecto | "Usar kebab-case para archivos" |
| `preference` | Preferencia del usuario/equipo | "Preferir Tailwind sobre CSS modules" |
| `learned_fix` | Solucion aprendida | "Para error X, la solucion es Y" |

## Como se Usa

### Inyeccion Automatica

Cuando un agente inicia una tarea, el sistema busca memorias relevantes y las inyecta en el prompt:

```
## Relevant Context
[pattern] Los componentes React usan forwardRef y displayName
[convention] El proyecto usa pnpm, no npm
[learned_fix] Task "Implementar navbar" completada exitosamente.
  Cambios en src/components/layout/navbar.tsx
```

### Guardado Automatico

Al completar una tarea exitosamente, se guarda automaticamente:
- Que la tarea se completo
- En que archivos se hicieron cambios
- El branch/worktree usado

### Guardado Manual via MCP

Los agentes pueden guardar memorias durante la ejecucion usando `squad_save_memory`:

```json
{
  "type": "convention",
  "key": "import-order",
  "content": "El proyecto ordena imports: React, Next, libs externas, locales",
  "confidence": 0.9
}
```

## Confianza

Cada memoria tiene un score de **confianza** (0.0 a 1.0):

- **0.9+**: Patron confirmado multiples veces
- **0.7-0.9**: Patron observado con alta probabilidad
- **0.5-0.7**: Patron probable pero no confirmado
- **< 0.5**: Patron debil, podria ser incorrecto

Las memorias con mayor confianza se priorizan en el contexto.

## Contador de Uso

Cada vez que una memoria se usa en un prompt, se incrementa su `usageCount`. Esto permite:
- Identificar las memorias mas utiles
- Priorizar memorias frecuentemente usadas
- Limpiar memorias que nunca se usan

## API

```
GET  /api/memory?projectId=xxx&agentId=yyy
  → [...memories]

POST /api/memory
  Body: { projectId, agentId?, type, key, content, confidence }
  → { id, ... }

POST /api/memory/search
  Body: { projectId, agentId?, query, type?, limit? }
  → [...matching memories]
```

## MemoryStore API

```typescript
// Agregar memoria
await memoryStore.addMemory({
  projectId: 'proj-1',
  agentId: 'agent-1',
  type: 'convention',
  key: 'file-naming',
  content: 'Usar kebab-case para nombres de archivo',
  confidence: 0.85,
});

// Buscar memorias relevantes
const memories = await memoryStore.searchMemories({
  projectId: 'proj-1',
  query: 'naming conventions',
  limit: 10,
});

// Obtener contexto para prompt
const context = await memoryStore.getRelevantContext(
  'proj-1',
  'agent-1',
  'Implementar formulario de login'
);
```
