"use client";

import { useState } from "react";
import { Import, Loader2, Search, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

interface ImportResult {
  imported: number;
  skipped: number;
  keys: string[];
}

export function JiraImportDialog({ projectId }: { projectId: string | null }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [epicKey, setEpicKey] = useState("");
  const [jql, setJql] = useState("");
  const [label, setLabel] = useState("Claude");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const importTasks = async (mode: string, extra: Record<string, string> = {}) => {
    if (!projectId) {
      setError("No project selected. Go to Settings > Repository first.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/jira/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, projectId, ...extra }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setResult(data);
    } catch (err) {
      setError(String(err));
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" className="gap-1.5" />
        }
      >
        <Import className="h-3.5 w-3.5" />
        Import from Jira
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import from Jira</DialogTitle>
          <DialogDescription>
            Pull tasks from Jira into your board
          </DialogDescription>
        </DialogHeader>

        {/* MCP info banner */}
        <div className="flex items-start gap-2 rounded-md border border-blue-500/20 bg-blue-500/5 px-3 py-2">
          <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-blue-600 dark:text-blue-400">
              Jira integration uses the Atlassian MCP server. Make sure it&apos;s configured in your Claude Code settings.
            </p>
          </div>
          <Badge className="shrink-0 bg-blue-500/10 text-blue-600 border-blue-500/20 text-[10px]">
            MCP
          </Badge>
        </div>

        <Tabs defaultValue="epic" className="mt-2">
          <TabsList className="w-full">
            <TabsTrigger value="epic" className="flex-1">Epic</TabsTrigger>
            <TabsTrigger value="label" className="flex-1">Label</TabsTrigger>
            <TabsTrigger value="mine" className="flex-1">My Tasks</TabsTrigger>
            <TabsTrigger value="jql" className="flex-1">JQL</TabsTrigger>
          </TabsList>

          <TabsContent value="epic" className="space-y-3 mt-3">
            <Input
              placeholder="Epic key (e.g. PROJ-100)"
              value={epicKey}
              onChange={(e) => setEpicKey(e.target.value)}
            />
            <Button
              onClick={() => importTasks("epic", { epicKey })}
              disabled={loading || !epicKey}
              className="w-full"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
              Import Epic
            </Button>
          </TabsContent>

          <TabsContent value="label" className="space-y-3 mt-3">
            <Input
              placeholder="Label name"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <Button
              onClick={() => importTasks("label", { label })}
              disabled={loading || !label}
              className="w-full"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
              Import by Label
            </Button>
          </TabsContent>

          <TabsContent value="mine" className="space-y-3 mt-3">
            <p className="text-sm text-muted-foreground">
              Import all tasks assigned to you in Jira.
            </p>
            <Button
              onClick={() => importTasks("my_issues")}
              disabled={loading}
              className="w-full"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
              Import My Tasks
            </Button>
          </TabsContent>

          <TabsContent value="jql" className="space-y-3 mt-3">
            <Input
              placeholder='project = "PROJ" AND status = "To Do"'
              value={jql}
              onChange={(e) => setJql(e.target.value)}
            />
            <Button
              onClick={() => importTasks("jql", { jql })}
              disabled={loading || !jql}
              className="w-full"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
              Import by JQL
            </Button>
          </TabsContent>
        </Tabs>

        {/* Results */}
        {result && (
          <div className="mt-3 rounded-md border border-border bg-muted/50 p-3">
            <div className="flex items-center gap-2">
              <Badge className="bg-green-500/10 text-green-600">
                {result.imported} imported
              </Badge>
              {result.skipped > 0 && (
                <Badge variant="outline">{result.skipped} skipped (existing)</Badge>
              )}
            </div>
            {result.keys.length > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                {result.keys.join(", ")}
              </p>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <p className="mt-3 text-sm text-destructive">{error}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
