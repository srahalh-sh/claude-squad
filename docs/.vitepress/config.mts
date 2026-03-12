import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Claude Squad',
  description: 'Dashboard de gestion de tareas con agentes autonomos de IA',
  lang: 'es-ES',
  base: '/',
  ignoreDeadLinks: [/localhost/],

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
  ],

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'Claude Squad',

    nav: [
      { text: 'Guia', link: '/guide/getting-started' },
      { text: 'API', link: '/api/overview' },
      { text: 'Arquitectura', link: '/architecture/overview' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: 'Introduccion',
          items: [
            { text: 'Que es Claude Squad?', link: '/guide/what-is-claude-squad' },
            { text: 'Inicio Rapido', link: '/guide/getting-started' },
            { text: 'Instalacion', link: '/guide/installation' },
            { text: 'Configuracion', link: '/guide/configuration' },
          ],
        },
        {
          text: 'Funcionalidades',
          items: [
            { text: 'Board Kanban', link: '/guide/kanban-board' },
            { text: 'Agentes', link: '/guide/agents' },
            { text: 'Chat con Agentes', link: '/guide/chat' },
            { text: 'Ejecucion Autonoma', link: '/guide/autonomous-execution' },
            { text: 'Git Worktrees', link: '/guide/worktrees' },
          ],
        },
        {
          text: 'Integraciones',
          items: [
            { text: 'Claude Code CLI', link: '/guide/claude-cli' },
            { text: 'Jira', link: '/guide/jira' },
            { text: 'GitHub', link: '/guide/github' },
            { text: 'MCP & Tools', link: '/guide/mcp' },
          ],
        },
        {
          text: 'Avanzado',
          items: [
            { text: 'Memoria de Agentes', link: '/guide/memory' },
            { text: 'Agentes Personalizados', link: '/guide/custom-agents' },
            { text: 'Metricas', link: '/guide/metrics' },
          ],
        },
      ],
      '/api/': [
        {
          text: 'API Reference',
          items: [
            { text: 'Vision General', link: '/api/overview' },
            { text: 'Tasks', link: '/api/tasks' },
            { text: 'Agents', link: '/api/agents' },
            { text: 'Chat', link: '/api/chat' },
            { text: 'Claude Sessions', link: '/api/claude' },
            { text: 'Jira', link: '/api/jira' },
            { text: 'GitHub', link: '/api/github' },
            { text: 'Memory', link: '/api/memory' },
            { text: 'Settings', link: '/api/settings' },
          ],
        },
      ],
      '/architecture/': [
        {
          text: 'Arquitectura',
          items: [
            { text: 'Vision General', link: '/architecture/overview' },
            { text: 'Stack Tecnologico', link: '/architecture/tech-stack' },
            { text: 'Base de Datos', link: '/architecture/database' },
            { text: 'Pipeline de Agentes', link: '/architecture/agent-pipeline' },
            { text: 'Streaming & Eventos', link: '/architecture/events' },
          ],
        },
      ],
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/tu-usuario/claude-squad' },
    ],

    search: {
      provider: 'local',
    },

    footer: {
      message: 'Hecho con Claude Code + VitePress',
      copyright: 'MIT License',
    },

    outline: {
      level: [2, 3],
      label: 'En esta pagina',
    },

    editLink: {
      pattern: 'https://github.com/tu-usuario/claude-squad/edit/main/docs/:path',
      text: 'Editar esta pagina en GitHub',
    },

    lastUpdated: {
      text: 'Ultima actualizacion',
    },
  },
})
