import { parseJsonSafe } from "@/lib/utils";

export interface JiraConfig {
  baseUrl: string;
  email: string;
  apiToken: string;
}

export interface JiraIssue {
  key: string;
  summary: string;
  description: string | null;
  status: string;
  priority: string;
  assignee: string | null;
  labels: string[];
  issueType: string;
  epicKey: string | null;
  subtasks: { key: string; summary: string; status: string }[];
  created: string;
  updated: string;
}

export interface JiraEpic {
  key: string;
  summary: string;
  description: string | null;
  status: string;
  childIssues: JiraIssue[];
}

export class JiraClient {
  private baseUrl: string;
  private authHeader: string;

  constructor(config: JiraConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.authHeader = Buffer.from(`${config.email}:${config.apiToken}`).toString("base64");
  }

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}/rest/api/3${path}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Basic ${this.authHeader}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...options?.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      throw new Error(`Jira API error ${response.status}: ${errorText}`);
    }

    return response.json() as Promise<T>;
  }

  async testConnection(): Promise<{ ok: boolean; user?: string; error?: string }> {
    try {
      const result = await this.request<{ displayName: string }>("/myself");
      return { ok: true, user: result.displayName };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  async searchIssues(jql: string, maxResults = 50): Promise<JiraIssue[]> {
    const result = await this.request<{
      issues: Array<{
        key: string;
        fields: {
          summary: string;
          description: unknown;
          status: { name: string };
          priority: { name: string };
          assignee: { displayName: string } | null;
          labels: string[];
          issuetype: { name: string };
          parent?: { key: string };
          subtasks?: Array<{
            key: string;
            fields: { summary: string; status: { name: string } };
          }>;
          created: string;
          updated: string;
        };
      }>;
    }>(`/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&fields=summary,description,status,priority,assignee,labels,issuetype,parent,subtasks,created,updated`);

    return result.issues.map((issue) => ({
      key: issue.key,
      summary: issue.fields.summary,
      description: this.extractDescription(issue.fields.description),
      status: issue.fields.status.name,
      priority: issue.fields.priority.name,
      assignee: issue.fields.assignee?.displayName || null,
      labels: issue.fields.labels || [],
      issueType: issue.fields.issuetype.name,
      epicKey: issue.fields.parent?.key || null,
      subtasks: (issue.fields.subtasks || []).map((st) => ({
        key: st.key,
        summary: st.fields.summary,
        status: st.fields.status.name,
      })),
      created: issue.fields.created,
      updated: issue.fields.updated,
    }));
  }

  async getEpicWithChildren(epicKey: string): Promise<JiraEpic> {
    const [epicIssues, childIssues] = await Promise.all([
      this.searchIssues(`key = "${epicKey}"`, 1),
      this.searchIssues(`parent = "${epicKey}" ORDER BY created ASC`, 100),
    ]);

    const epic = epicIssues[0];
    if (!epic) throw new Error(`Epic ${epicKey} not found`);

    return {
      key: epic.key,
      summary: epic.summary,
      description: epic.description,
      status: epic.status,
      childIssues: childIssues,
    };
  }

  async getIssuesByLabel(label: string, projectKey?: string): Promise<JiraIssue[]> {
    let jql = `labels = "${label}"`;
    if (projectKey) jql += ` AND project = "${projectKey}"`;
    jql += " ORDER BY created DESC";
    return this.searchIssues(jql);
  }

  async getMyIssues(projectKey?: string): Promise<JiraIssue[]> {
    let jql = "assignee = currentUser()";
    if (projectKey) jql += ` AND project = "${projectKey}"`;
    jql += " ORDER BY updated DESC";
    return this.searchIssues(jql);
  }

  async addComment(issueKey: string, body: string): Promise<void> {
    await this.request(`/issue/${issueKey}/comment`, {
      method: "POST",
      body: JSON.stringify({
        body: {
          type: "doc",
          version: 1,
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: body }],
            },
          ],
        },
      }),
    });
  }

  async transitionIssue(issueKey: string, transitionName: string): Promise<void> {
    const transitions = await this.request<{
      transitions: Array<{ id: string; name: string }>;
    }>(`/issue/${issueKey}/transitions`);

    const transition = transitions.transitions.find(
      (t) => t.name.toLowerCase() === transitionName.toLowerCase()
    );

    if (!transition) {
      const available = transitions.transitions.map((t) => t.name).join(", ");
      throw new Error(`Transition "${transitionName}" not found. Available: ${available}`);
    }

    await this.request(`/issue/${issueKey}/transitions`, {
      method: "POST",
      body: JSON.stringify({ transition: { id: transition.id } }),
    });
  }

  private extractDescription(desc: unknown): string | null {
    if (!desc) return null;
    if (typeof desc === "string") return desc;

    // Atlassian Document Format - extract text recursively
    try {
      return this.extractAdfText(desc as Record<string, unknown>);
    } catch {
      return JSON.stringify(desc);
    }
  }

  private extractAdfText(node: Record<string, unknown>): string {
    if (node.type === "text") return (node.text as string) || "";

    const content = node.content as Record<string, unknown>[] | undefined;
    if (!content || !Array.isArray(content)) return "";

    return content
      .map((child) => this.extractAdfText(child))
      .join(node.type === "paragraph" ? "\n" : "");
  }
}
