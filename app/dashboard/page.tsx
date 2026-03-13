"use client";

import { KanbanBoard } from "@/components/board/kanban-board";

export default function DashboardPage() {
  return (
    <div className="h-full p-6">
      <KanbanBoard />
    </div>
  );
}
