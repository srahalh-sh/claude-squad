export interface Project {
  id: string;
  name: string;
  path: string;
  jiraProjectKey: string | null;
  jiraBaseUrl: string | null;
  githubOwner: string | null;
  githubRepo: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface JiraConfig {
  baseUrl: string;
  email: string;
  apiToken: string;
}

export interface GitHubConfig {
  token: string;
  owner: string;
  repo: string;
}

export interface ClaudeConfig {
  isAuthenticated: boolean;
  defaultModel: string;
  maxConcurrentAgents: number;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  chatPanelWidth: number;
  sidebarCollapsed: boolean;
  maxConcurrentAgents: number;
  defaultAgentModel: string;
  autoExecuteOnMove: boolean;
  autoReviewOnComplete: boolean;
  autoCreatePrOnApprove: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  chatPanelWidth: 380,
  sidebarCollapsed: false,
  maxConcurrentAgents: 3,
  defaultAgentModel: 'sonnet',
  autoExecuteOnMove: true,
  autoReviewOnComplete: true,
  autoCreatePrOnApprove: true,
};
