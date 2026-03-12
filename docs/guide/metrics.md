# Metricas

La pagina de **Metrics** muestra un dashboard con el estado general del proyecto y el rendimiento de los agentes.

## Tarjetas de Resumen

| Metrica | Descripcion |
|---|---|
| **Total Tasks** | Numero total de tareas en todas las columnas |
| **Completed** | Tareas en "Done" con porcentaje de completado |
| **In Progress** | Tareas actualmente en ejecucion |
| **Active Agents** | Agentes activos / total configurados |

## Distribucion de Tareas

Grafico de barras horizontales mostrando cuantas tareas hay en cada columna:

- **To Do**: Gris
- **In Progress**: Azul
- **In Review**: Ambar
- **Done**: Verde

Cada barra muestra el porcentaje relativo al total.

## Overview de Agentes

Lista de todos los agentes con:

- **Avatar y nombre**
- **Modelo** (opus/sonnet/haiku)
- **Estado actual**: running, idle, error

## Acceso

Navega a **Metrics** desde el sidebar izquierdo (icono de grafico de barras).

## Datos

Las metricas se calculan en tiempo real desde:
- `GET /api/tasks` — Estado de todas las tareas
- Zustand agent store — Estado runtime de agentes

No hay persistencia de metricas historicas en la version actual. Los datos reflejan el estado actual del proyecto.
