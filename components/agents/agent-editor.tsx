"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  type Agent,
  type CreateAgentInput,
  type UpdateAgentInput,
  type AgentRole,
  type AgentModel,
  type AgentCapability,
  type PermissionMode,
  ROLE_LABELS,
  ROLE_AVATARS,
  ROLE_COLORS,
} from "@/types/agent";

const ALL_CAPABILITIES: AgentCapability[] = [
  "orchestrate",
  "decompose",
  "assign",
  "implement",
  "design",
  "review",
  "test",
  "debug",
  "refactor",
  "document",
  "deploy",
  "communicate",
];

const COMMON_TOOLS = [
  "Read",
  "Edit",
  "Write",
  "Bash",
  "Glob",
  "Grep",
  "Agent",
  "WebFetch",
  "WebSearch",
];

const PRESET_COLORS = [
  "#8B5CF6",
  "#EC4899",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#6366F1",
  "#EF4444",
  "#14B8A6",
  "#F97316",
  "#6B7280",
];

interface AgentEditorProps {
  agent?: Agent;
  onSave: (data: CreateAgentInput | UpdateAgentInput) => void;
  onDelete?: () => void;
  onCancel: () => void;
  isSaving?: boolean;
  isDeleting?: boolean;
  mode: "create" | "edit";
}

export function AgentEditor({
  agent,
  onSave,
  onDelete,
  onCancel,
  isSaving,
  isDeleting,
  mode,
}: AgentEditorProps) {
  const [name, setName] = useState(agent?.name ?? "");
  const [role, setRole] = useState<AgentRole>(agent?.role ?? "custom");
  const [description, setDescription] = useState(agent?.description ?? "");
  const [systemPrompt, setSystemPrompt] = useState(agent?.systemPrompt ?? "");
  const [avatar, setAvatar] = useState(agent?.avatar ?? "");
  const [color, setColor] = useState(
    agent?.color ?? ROLE_COLORS["custom"]
  );
  const [model, setModel] = useState<AgentModel>(agent?.model ?? "sonnet");
  const [capabilities, setCapabilities] = useState<AgentCapability[]>(
    agent?.capabilities ?? []
  );
  const [allowedTools, setAllowedTools] = useState<string[]>(
    agent?.allowedTools ?? []
  );
  const [permissionMode, setPermissionMode] = useState<PermissionMode>(
    agent?.permissionMode ?? "dontAsk"
  );
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<string>(
    agent?.maxBudgetUsd != null ? String(agent.maxBudgetUsd) : ""
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Name is required";
    if (!systemPrompt.trim()) errs.systemPrompt = "System prompt is required";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSave() {
    if (!validate()) return;
    const data: CreateAgentInput | UpdateAgentInput = {
      name: name.trim(),
      role,
      description: description.trim() || undefined,
      systemPrompt: systemPrompt.trim(),
      avatar: avatar.trim() || ROLE_AVATARS[role],
      color,
      model,
      capabilities,
      allowedTools,
      permissionMode,
      maxBudgetUsd: maxBudgetUsd ? Number(maxBudgetUsd) : undefined,
    };
    onSave(data);
  }

  function handleRoleChange(r: AgentRole) {
    setRole(r);
    if (!avatar) setAvatar(ROLE_AVATARS[r]);
    if (color === ROLE_COLORS["custom"] || !agent?.color) {
      setColor(ROLE_COLORS[r]);
    }
  }

  function toggleCapability(cap: AgentCapability) {
    setCapabilities((prev) =>
      prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]
    );
  }

  function toggleTool(tool: string) {
    setAllowedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  }

  function handleResetToDefault() {
    if (!agent) return;
    setName(agent.name);
    setRole(agent.role);
    setDescription(agent.description ?? "");
    setSystemPrompt(agent.systemPrompt);
    setAvatar(agent.avatar ?? "");
    setColor(agent.color ?? ROLE_COLORS[agent.role]);
    setModel(agent.model);
    setCapabilities(agent.capabilities);
    setAllowedTools(agent.allowedTools);
    setPermissionMode(agent.permissionMode);
    setMaxBudgetUsd(agent.maxBudgetUsd != null ? String(agent.maxBudgetUsd) : "");
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Name + Role */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Name *</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Agent name"
            className={errors.name ? "border-destructive" : ""}
          />
          {errors.name && (
            <span className="text-xs text-destructive">{errors.name}</span>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Role</label>
          <Select
            value={role}
            onValueChange={(v) => handleRoleChange(v as AgentRole)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(ROLE_LABELS) as AgentRole[]).map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_AVATARS[r]} {ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Description</label>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Brief description of the agent's role"
        />
      </div>

      {/* Avatar + Color */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Avatar (emoji)</label>
          <Input
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder={ROLE_AVATARS[role]}
            maxLength={4}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Color</label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110"
                style={{
                  backgroundColor: c,
                  borderColor: color === c ? "white" : "transparent",
                  outline: color === c ? `2px solid ${c}` : "none",
                }}
                title={c}
              />
            ))}
          </div>
        </div>
      </div>

      <Separator />

      {/* System Prompt */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">System Prompt *</label>
        <Textarea
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          placeholder="Describe the agent's behavior, responsibilities, and communication style..."
          className={`min-h-[140px] font-mono text-sm ${errors.systemPrompt ? "border-destructive" : ""}`}
          rows={7}
        />
        {errors.systemPrompt && (
          <span className="text-xs text-destructive">{errors.systemPrompt}</span>
        )}
      </div>

      <Separator />

      {/* Model + Permission Mode */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Model</label>
          <Select
            value={model}
            onValueChange={(v) => setModel(v as AgentModel)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="opus">Claude Opus</SelectItem>
              <SelectItem value="sonnet">Claude Sonnet</SelectItem>
              <SelectItem value="haiku">Claude Haiku</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Permission Mode</label>
          <Select
            value={permissionMode}
            onValueChange={(v) => setPermissionMode(v as PermissionMode)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default</SelectItem>
              <SelectItem value="dontAsk">Don&apos;t Ask</SelectItem>
              <SelectItem value="acceptEdits">Accept Edits</SelectItem>
              <SelectItem value="plan">Plan Only</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Budget */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Budget Limit (USD)</label>
        <Input
          type="number"
          min="0"
          step="0.5"
          value={maxBudgetUsd}
          onChange={(e) => setMaxBudgetUsd(e.target.value)}
          placeholder="No limit"
          className="max-w-[180px]"
        />
        <span className="text-xs text-muted-foreground">
          Leave empty for no budget limit
        </span>
      </div>

      <Separator />

      {/* Capabilities */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium">Capabilities</label>
        <div className="flex flex-wrap gap-1.5">
          {ALL_CAPABILITIES.map((cap) => (
            <button
              key={cap}
              type="button"
              onClick={() => toggleCapability(cap)}
              className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
              style={
                capabilities.includes(cap)
                  ? { backgroundColor: color, borderColor: color, color: "white" }
                  : {}
              }
            >
              {cap}
            </button>
          ))}
        </div>
      </div>

      {/* Allowed Tools */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium">Allowed Tools</label>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_TOOLS.map((tool) => (
            <Badge
              key={tool}
              variant={allowedTools.includes(tool) ? "default" : "outline"}
              className="cursor-pointer select-none"
              onClick={() => toggleTool(tool)}
            >
              {tool}
            </Badge>
          ))}
        </div>
      </div>

      <Separator />

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {mode === "edit" && agent?.isBuiltIn && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetToDefault}
            >
              Reset to default
            </Button>
          )}
          {mode === "edit" && !agent?.isBuiltIn && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Agent"}
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving
              ? "Saving..."
              : mode === "create"
              ? "Create Agent"
              : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
