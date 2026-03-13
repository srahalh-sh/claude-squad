"use client";

import Link from "next/link";
import { FolderOpen, Zap, ChevronRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const sections = [
  {
    title: "Integrations",
    description: "Connect Claude Code CLI, Jira, and GitHub",
    href: "/settings/integrations",
    icon: Zap,
  },
  {
    title: "Repository",
    description: "Manage local repositories for agents",
    href: "/settings/repository",
    icon: FolderOpen,
  },
];

export default function SettingsPage() {
  return (
    <div className="h-full p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure Claude Squad preferences and integrations
        </p>
      </div>

      <div className="flex flex-col gap-5">
        {sections.map((section) => (
          <Link key={section.href} href={section.href} className="block">
            <Card className="transition-colors hover:bg-accent/50 cursor-pointer">
              <CardHeader className="flex flex-row items-center gap-4 py-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                  <section.icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-base">{section.title}</CardTitle>
                  <CardDescription className="text-sm">
                    {section.description}
                  </CardDescription>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
