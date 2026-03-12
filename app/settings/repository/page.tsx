"use client";

import { useState, useEffect } from "react";
import { FolderOpen, Plus, Loader2, Trash2, CheckCircle2, Pencil, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useProjectStore } from "@/stores/project-store";
import { cn } from "@/lib/utils";

export default function RepositoryPage() {
  const { projects, activeProjectId, addProject, setActiveProject, setProjects, removeProject, updateProject } = useProjectStore();
  const [name, setName] = useState("");
  const [path, setPath] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPath, setEditPath] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  // Sync from DB on mount
  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setProjects(data);
        }
      })
      .catch(() => {});
  }, [setProjects]);

  const handleAddProject = async () => {
    if (!name || !path) return;
    setLoading(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, path }),
      });
      const project = await res.json();
      if (project.id) {
        addProject(project);
        setActiveProject(project.id);
        setName("");
        setPath("");
      }
    } catch (error) {
      console.error("Failed to add project:", error);
    }
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await fetch(`/api/projects/${id}`, { method: "DELETE" });
      removeProject(id);
    } catch (error) {
      console.error("Failed to delete project:", error);
    }
    setDeletingId(null);
  };

  const startEdit = (project: { id: string; name: string; path: string }) => {
    setEditingId(project.id);
    setEditName(project.name);
    setEditPath(project.path);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditPath("");
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim() || !editPath.trim()) return;
    setSavingId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim(), path: editPath.trim() }),
      });
      const updated = await res.json();
      if (updated.id) {
        updateProject(id, { name: updated.name, path: updated.path });
        setEditingId(null);
      }
    } catch (error) {
      console.error("Failed to update project:", error);
    }
    setSavingId(null);
  };

  return (
    <div className="h-full p-6 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Repository</h1>
        <p className="text-sm text-muted-foreground">
          Manage local repositories that agents will work on
        </p>
      </div>

      <div className="space-y-6">
        {/* Add new project */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Add Project</CardTitle>
            <CardDescription>
              Link a local git repository for agents to work on
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="Project name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              placeholder="/path/to/your/project"
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
            <Button onClick={handleAddProject} disabled={loading || !name || !path} size="sm">
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Add Project
            </Button>
          </CardContent>
        </Card>

        {/* Existing projects */}
        {projects.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Projects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {projects.map((project) => {
                  const isActive = project.id === activeProjectId;
                  const isEditing = editingId === project.id;

                  return (
                    <div
                      key={project.id}
                      className={cn(
                        "rounded-md border p-3 transition-colors",
                        isActive ? "border-primary/50 bg-primary/5" : "border-border"
                      )}
                    >
                      {isEditing ? (
                        /* Edit mode */
                        <div className="space-y-2">
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Project name"
                            className="h-8 text-sm"
                            autoFocus
                          />
                          <Input
                            value={editPath}
                            onChange={(e) => setEditPath(e.target.value)}
                            placeholder="/path/to/project"
                            className="h-8 text-sm font-mono"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              className="h-7 px-3 text-xs"
                              onClick={() => handleSaveEdit(project.id)}
                              disabled={savingId === project.id || !editName.trim() || !editPath.trim()}
                            >
                              {savingId === project.id ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Check className="h-3 w-3 mr-1" />
                              )}
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-3 text-xs"
                              onClick={cancelEdit}
                            >
                              <X className="h-3 w-3 mr-1" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        /* View mode */
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <FolderOpen className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium">{project.name}</p>
                                {isActive && (
                                  <span className="flex items-center gap-1 text-[10px] font-medium text-primary">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Active
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">{project.path}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {!isActive && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setActiveProject(project.id)}
                              >
                                Set Active
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-foreground"
                              onClick={() => startEdit(project)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => handleDelete(project.id)}
                              disabled={deletingId === project.id}
                            >
                              {deletingId === project.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {projects.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <FolderOpen className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No projects added yet. Add a local repository to get started.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
