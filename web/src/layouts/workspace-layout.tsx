"use client";

import { Settings } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { startTransition, useEffect, useState } from "react";
import { useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { markWorkspaceShown } from "@/utils/signed-in-document";
import { useSignInSplash } from "@/stores/sign-in-splash";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { signOut } from "@/features/auth/services/sign-out";
import { useIsMobile } from "@/hooks/use-mobile";
import { WorkspaceRoleProvider } from "@/hooks/use-workspace-role";
import { WorkspaceAccountMenu } from "@/layouts/workspace-account-menu";
import { WorkspaceNotifications } from "@/layouts/workspace-notifications";
import { WorkspaceSidebar } from "@/layouts/workspace-sidebar";
import { createWorkspaceStore } from "@/stores/workspace-store";
import type { WorkspaceRole } from "@/types/role";

function WorkspaceSidebarTrigger() {
  const { isMobile, open } = useSidebar();
  const desktopLabel = open ? "Collapse sidebar" : "Expand sidebar";

  return (
    <SidebarTrigger
      aria-label={isMobile ? "Open navigation" : desktopLabel}
      variant="plain"
      size="icon"
      className="col-start-1 row-start-1 min-h-pms-touch min-w-pms-touch shrink-0"
    />
  );
}

interface WorkspaceLayoutProps {
  children: ReactNode;
  role: WorkspaceRole;
  companyName?: string | null;
  accountName: string;
  firstName: string;
  /** True while the session data loads: the header shows skeletons. */
  isLoading?: boolean;
}

export function WorkspaceLayout({
  children,
  role,
  companyName,
  accountName,
  firstName,
  isLoading = false,
}: WorkspaceLayoutProps) {
  useEffect(() => {
    markWorkspaceShown();
    useSignInSplash.getState().workspaceReady();
  }, []);
  const isMobile = useIsMobile();
  const [store] = useState(createWorkspaceStore);
  const isSidebarOpen = useStore(store, (state) => state.isSidebarOpen);
  const setSidebarOpen = useStore(store, (state) => state.setSidebarOpen);
  const accountMenuProps = {
    name: accountName,
    firstName,
    role,
    onLogout: () => startTransition(signOut),
  };

  return (
    <SidebarProvider
      className="h-dvh"
      enableKeyboardShortcut={false}
      style={{ "--sidebar-width": "var(--pms-sidebar-width)" } as CSSProperties}
      open={isSidebarOpen}
      onOpenChange={setSidebarOpen}
    >
      <WorkspaceSidebar
        role={role}
        companyName={companyName}
        mobileAccountMenu={
          <WorkspaceAccountMenu {...accountMenuProps} placement="sidebar" />
        }
      />
      <SidebarInset className="min-w-0">
        <header className="flex min-h-pms-header shrink-0 items-center justify-between gap-2 border-b bg-background px-3">
          <WorkspaceSidebarTrigger />
          <div className="flex items-center justify-end gap-1">
            <WorkspaceNotifications canViewCycleAttention={role === "hr" && !isLoading} />
            <Popover>
              <PopoverTrigger
                aria-label="Settings"
                render={
                  <Button
                    type="button"
                    variant="plain"
                    size="icon"
                    className="min-h-pms-touch min-w-pms-touch"
                  />
                }
              >
                <Settings aria-hidden="true" className="size-pms-icon-control" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="max-w-(--available-width) rounded-pms-overlay p-3"
              >
                <PopoverTitle className="text-pms-section-title">
                  Settings
                </PopoverTitle>
                <p className="text-pms-label text-muted-foreground">
                  Settings will appear here once connected.
                </p>
              </PopoverContent>
            </Popover>
            {!isMobile && (
              <div className="hidden lg:block">
                {isLoading ? (
                  <div
                    aria-hidden="true"
                    className="flex min-h-pms-touch min-w-pms-touch items-center justify-center"
                  >
                    <Skeleton className="size-10 rounded-full" />
                  </div>
                ) : (
                  <WorkspaceAccountMenu {...accountMenuProps} />
                )}
              </div>
            )}
          </div>
        </header>
        <div id="workspace-content" className="relative min-h-0 flex-1 overflow-y-auto">
          <WorkspaceRoleProvider value={role}>{children}</WorkspaceRoleProvider>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
