"use client";

import { useState, useEffect } from "react";
import { CheckCircle, XCircle, Loader2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ConnectionStatus {
  ok: boolean;
  user?: string;
  error?: string;
}

export default function IntegrationsPage() {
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
              <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                MCP
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-2 rounded-md border border-blue-500/20 bg-blue-500/5 px-3 py-2">
              <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <p className="text-sm text-blue-600 dark:text-blue-400">
                Jira integration is handled by the Atlassian MCP server configured in Claude Code. No credentials needed here — configure it via <code className="rounded bg-muted px-1 py-0.5 text-xs">claude mcp add</code> or your Claude Code settings file.
              </p>
            </div>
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
