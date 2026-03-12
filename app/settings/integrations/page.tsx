"use client";

import { useState, useEffect } from "react";
import { Zap, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface ConnectionStatus {
  ok: boolean;
  user?: string;
  error?: string;
}

export default function IntegrationsPage() {
  // Jira state
  const [jiraUrl, setJiraUrl] = useState("");
  const [jiraEmail, setJiraEmail] = useState("");
  const [jiraToken, setJiraToken] = useState("");
  const [jiraStatus, setJiraStatus] = useState<ConnectionStatus | null>(null);
  const [jiraLoading, setJiraLoading] = useState(false);

  // GitHub state
  const [ghStatus, setGhStatus] = useState<ConnectionStatus | null>(null);
  const [ghLoading, setGhLoading] = useState(false);

  // Claude state
  const [claudeStatus, setClaudeStatus] = useState<{ isAuthenticated: boolean; version: string | null } | null>(null);
  const [claudeLoading, setClaudeLoading] = useState(false);

  // Check GitHub status on load
  useEffect(() => {
    checkGitHub();
    checkClaude();
  }, []);

  const connectJira = async () => {
    setJiraLoading(true);
    try {
      const res = await fetch("/api/jira/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: jiraUrl, email: jiraEmail, apiToken: jiraToken }),
      });
      const data = await res.json();
      setJiraStatus(data);
    } catch (error) {
      setJiraStatus({ ok: false, error: String(error) });
    }
    setJiraLoading(false);
  };

  const checkGitHub = async () => {
    setGhLoading(true);
    try {
      const res = await fetch("/api/github/status");
      const data = await res.json();
      setGhStatus(data);
    } catch (error) {
      setGhStatus({ ok: false, error: String(error) });
    }
    setGhLoading(false);
  };

  const checkClaude = async () => {
    setClaudeLoading(true);
    try {
      const res = await fetch("/api/claude/status");
      const data = await res.json();
      setClaudeStatus(data);
    } catch {
      setClaudeStatus({ isAuthenticated: false, version: null });
    }
    setClaudeLoading(false);
  };

  const StatusBadge = ({ ok, loading }: { ok: boolean | null; loading: boolean }) => {
    if (loading) return <Badge variant="outline"><Loader2 className="h-3 w-3 animate-spin mr-1" />Checking...</Badge>;
    if (ok === null) return <Badge variant="outline">Not checked</Badge>;
    return ok ? (
      <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
        <CheckCircle className="h-3 w-3 mr-1" />Connected
      </Badge>
    ) : (
      <Badge variant="destructive">
        <XCircle className="h-3 w-3 mr-1" />Disconnected
      </Badge>
    );
  };

  return (
    <div className="h-full p-6 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Connect external services to enable full functionality
        </p>
      </div>

      <div className="space-y-6">
        {/* Claude Code CLI */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Claude Code CLI</CardTitle>
                <CardDescription>
                  Primary execution engine for autonomous agents
                </CardDescription>
              </div>
              <StatusBadge ok={claudeStatus?.isAuthenticated ?? null} loading={claudeLoading} />
            </div>
          </CardHeader>
          <CardContent>
            {claudeStatus?.version && (
              <p className="text-sm text-muted-foreground mb-3">
                Version: {claudeStatus.version}
              </p>
            )}
            {!claudeStatus?.isAuthenticated && (
              <div className="text-sm text-muted-foreground space-y-1">
                <p>Run <code className="rounded bg-muted px-1 py-0.5">claude auth</code> in your terminal to authenticate.</p>
              </div>
            )}
            <Button variant="outline" size="sm" className="mt-2" onClick={checkClaude}>
              Refresh Status
            </Button>
          </CardContent>
        </Card>

        {/* Jira */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Jira</CardTitle>
                <CardDescription>
                  Import epics and tasks, sync status bidirectionally
                </CardDescription>
              </div>
              <StatusBadge ok={jiraStatus?.ok ?? null} loading={jiraLoading} />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="https://your-domain.atlassian.net"
              value={jiraUrl}
              onChange={(e) => setJiraUrl(e.target.value)}
            />
            <Input
              placeholder="your-email@company.com"
              value={jiraEmail}
              onChange={(e) => setJiraEmail(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Jira API Token"
              value={jiraToken}
              onChange={(e) => setJiraToken(e.target.value)}
            />
            {jiraStatus?.user && (
              <p className="text-sm text-green-600">Connected as: {jiraStatus.user}</p>
            )}
            {jiraStatus?.error && (
              <p className="text-sm text-destructive">{jiraStatus.error}</p>
            )}
            <Button
              onClick={connectJira}
              disabled={jiraLoading || !jiraUrl || !jiraEmail || !jiraToken}
              size="sm"
            >
              {jiraLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Connect to Jira
            </Button>
          </CardContent>
        </Card>

        {/* GitHub */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">GitHub</CardTitle>
                <CardDescription>
                  Create PRs, track reviews, manage branches
                </CardDescription>
              </div>
              <StatusBadge ok={ghStatus?.ok ?? null} loading={ghLoading} />
            </div>
          </CardHeader>
          <CardContent>
            {ghStatus?.user && (
              <p className="text-sm text-green-600 mb-3">Logged in as: {ghStatus.user}</p>
            )}
            {ghStatus && !ghStatus.ok && (
              <div className="text-sm text-muted-foreground space-y-1 mb-3">
                <p>Run <code className="rounded bg-muted px-1 py-0.5">gh auth login</code> in your terminal.</p>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={checkGitHub}>
              Refresh Status
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
