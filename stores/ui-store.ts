"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  sidebarCollapsed: boolean;
  chatPanelOpen: boolean;
  chatPanelWidth: number;
  activeView: "dashboard" | "agents" | "metrics" | "settings";
  activeChatRoomId: string | null;

  toggleSidebar: () => void;
  toggleChatPanel: () => void;
  setChatPanelWidth: (width: number) => void;
  setActiveView: (view: UIState["activeView"]) => void;
  setActiveChatRoom: (roomId: string | null) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      chatPanelOpen: true,
      chatPanelWidth: 380,
      activeView: "dashboard",
      activeChatRoomId: null,

      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      toggleChatPanel: () => set((s) => ({ chatPanelOpen: !s.chatPanelOpen })),
      setChatPanelWidth: (width) => set({ chatPanelWidth: width }),
      setActiveView: (view) => set({ activeView: view }),
      setActiveChatRoom: (roomId) => set({ activeChatRoomId: roomId, chatPanelOpen: true }),
    }),
    {
      name: "claude-squad-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        chatPanelOpen: state.chatPanelOpen,
        chatPanelWidth: state.chatPanelWidth,
      }),
    }
  )
);
