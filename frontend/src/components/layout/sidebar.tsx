"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Database,
  Kanban,
  House,
  Keyboard,
  SidebarSimple,
  Gear as SettingsIcon,
  SignOut,
  X,
} from "@phosphor-icons/react";
import { useHotkeys } from "react-hotkeys-hook";
import { toast } from "sonner";

import { ShortcutsModal } from "@/components/modals/shortcuts-modal";
import { useProjects, useSeedDemo } from "@/lib/api";
import { useUIStore } from "@/store/use-ui-store";
import { useTheme } from "@/components/providers/theme-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface SidebarProps {
  onOpenCreateProject?: () => void;
}

export function Sidebar({ onOpenCreateProject }: SidebarProps) {
  const pathname = usePathname();
  const { theme, getProjectNavUrl } = useTheme();
  const logoSrc =
    theme === "light" ? "/logotaskureblack.webp" : "/logotaskurewhite.webp";
  const { data: projects = [] } = useProjects();
  const seedDemoMutation = useSeedDemo();
  const { user, isAdmin, logout } = useAuth();
  const [isLogoHovered, setIsLogoHovered] = useState(false);

  const openCreateProject = useUIStore((s) => s.openCreateProject);
  const isShortcutsOpen = useUIStore((s) => s.isShortcutsOpen);
  const openShortcuts = useUIStore((s) => s.openShortcuts);
  const closeShortcuts = useUIStore((s) => s.closeShortcuts);
  const toggleShortcuts = useUIStore((s) => s.toggleShortcuts);
  const isSidebarCollapsed = useUIStore((s) => s.isSidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const isMobileMenuOpen = useUIStore((s) => s.isMobileMenuOpen);
  const closeMobileMenu = useUIStore((s) => s.closeMobileMenu);

  useHotkeys("n", () => {
    if (onOpenCreateProject) onOpenCreateProject();
    else openCreateProject();
  });
  useHotkeys("shift+?", toggleShortcuts);
  useHotkeys("esc", () => {
    closeShortcuts();
    closeMobileMenu();
  });

  const handleSeed = () => {
    toast.info("Seeding demo data...");
    seedDemoMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success("Demo data seeded successfully!");
        setTimeout(() => window.location.reload(), 600);
      },
      onError: (error) => {
        toast.error(`Failed to seed demo data: ${(error as Error).message}`);
      },
    });
  };

  const navItems = [
    { label: "Home", href: "/", icon: House, exact: true },
    { label: "Projects", href: "/projects", icon: Kanban, exact: false },
    { label: "Settings", href: "/settings", icon: SettingsIcon, exact: true },
  ];

  const sidebarContent = (isMobileView: boolean) => {
    const collapsed = !isMobileView && isSidebarCollapsed;

    return (
      <div className="flex flex-col h-full bg-surface-l1 text-foreground select-none">
        {/* Sidebar Header */}
        <div
          className={cn(
            "h-[44px] border-b border-border flex items-center shrink-0",
            collapsed ? "justify-center" : "justify-between px-3.5"
          )}
        >
          {collapsed ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleSidebar}
              onMouseEnter={() => setIsLogoHovered(true)}
              onMouseLeave={() => setIsLogoHovered(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              {isLogoHovered ? (
                <SidebarSimple className="size-4 text-foreground" />
              ) : (
                <Image
                  src={logoSrc}
                  alt="Taskure"
                  width={22}
                  height={22}
                  className="size-[22px] object-contain"
                />
              )}
            </Button>
          ) : (
            <>
              <Link
                href="/"
                onClick={() => isMobileView && closeMobileMenu()}
                className="flex items-center gap-2 min-w-0"
              >
                <Image
                  src={logoSrc}
                  alt="Taskure"
                  width={22}
                  height={22}
                  className="size-[22px] object-contain shrink-0"
                />
                <span className="text-[13px] font-semibold tracking-tight text-foreground whitespace-nowrap">
                  Taskure
                </span>
              </Link>

              {isMobileView ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={closeMobileMenu}
                  aria-label="Close Mobile Navigation"
                >
                  <X />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={toggleSidebar}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                >
                  <SidebarSimple />
                </Button>
              )}
            </>
          )}
        </div>

        {/* Nav Items */}
        <div className="flex-1 p-2 flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
          {navItems.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;

            const linkEl = (
              <Button
                key={item.href}
                asChild
                variant="ghost"
                size={collapsed ? "icon-sm" : "sm"}
                className={cn(
                  "h-[30px] justify-start font-medium",
                  collapsed ? "w-[30px] justify-center mx-auto px-0" : "w-full px-2.5 gap-2.5",
                  isActive
                    ? "bg-surface-l2 text-foreground border border-border hover:bg-surface-l2"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                )}
              >
                <Link
                  href={item.href}
                  onClick={() => isMobileView && closeMobileMenu()}
                  aria-label={collapsed ? item.label : undefined}
                >
                  <Icon
                    className={cn(
                      "size-[15px] shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              </Button>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              );
            }

            return linkEl;
          })}

          {!collapsed && projects.length > 0 && (
            <div className="pt-4 px-1 flex flex-col gap-1">
              <div className="text-[10px] font-mono text-muted-foreground/80 uppercase tracking-wider px-1.5">
                Projects ({projects.length})
              </div>
              <div className="flex flex-col gap-0.5">
                {projects.slice(0, 8).map((project) => {
                  const isProjectActive = pathname.includes(`/projects/${project.id}`);

                  return (
                    <Button
                      key={project.id}
                      asChild
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "h-[28px] w-full justify-start px-2 gap-2 text-[12px]",
                        isProjectActive
                          ? "bg-surface-l2 text-foreground border border-border hover:bg-surface-l2"
                          : "text-muted-foreground hover:text-foreground border border-transparent"
                      )}
                    >
                      <Link
                        href={getProjectNavUrl(project.id)}
                        onClick={() => isMobileView && closeMobileMenu()}
                      >
                        <span
                          className="size-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: project.color || "#5e6ad2" }}
                        />
                        <span className="truncate">{project.name}</span>
                      </Link>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <Separator />

        {/* Footer Utilities */}
        <div className="p-2 flex flex-col gap-0.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size={collapsed ? "icon-sm" : "sm"}
            onClick={() => {
              if (isMobileView) closeMobileMenu();
              openShortcuts();
            }}
            title={collapsed ? "Shortcuts" : undefined}
            aria-label={collapsed ? "Shortcuts" : undefined}
            className={cn(
              "h-8 text-[12.5px] font-medium text-muted-foreground hover:text-foreground",
              collapsed ? "mx-auto" : "w-full justify-between px-2.5"
            )}
          >
            <span className={cn("flex items-center", !collapsed && "gap-2")}>
              <Keyboard className="size-4 shrink-0" />
              {!collapsed && <span>Shortcuts</span>}
            </span>
            {!collapsed && (
              <kbd className="px-1.5 py-0.5 bg-surface-l2 border border-border rounded-[4px] text-[10px] font-mono text-primary font-semibold">
                ?
              </kbd>
            )}
          </Button>

          {isAdmin && (
            <Button
              type="button"
              variant="ghost"
              size={collapsed ? "icon-sm" : "sm"}
              onClick={handleSeed}
              disabled={seedDemoMutation.isPending}
              title={collapsed ? "Seed Demo Data" : undefined}
              aria-label={collapsed ? "Seed Demo Data" : undefined}
              className={cn(
                "h-8 text-[12.5px] font-medium text-muted-foreground hover:text-foreground",
                collapsed ? "mx-auto" : "w-full justify-start px-2.5 gap-2"
              )}
            >
              <Database className="size-4 shrink-0" />
              {!collapsed && (
                <span>{seedDemoMutation.isPending ? "Seeding..." : "Seed Demo Data"}</span>
              )}
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size={collapsed ? "icon-sm" : "sm"}
            onClick={() => {
              if (isMobileView) closeMobileMenu();
              logout();
            }}
            title={collapsed ? `Sign out (${user?.name || ""})` : undefined}
            aria-label="Sign out"
            className={cn(
              "h-8 text-[12.5px] font-medium text-muted-foreground hover:text-destructive",
              collapsed ? "mx-auto" : "w-full justify-start px-2.5 gap-2"
            )}
          >
            <SignOut className="size-4 shrink-0" />
            {!collapsed && (
              <span className="truncate">Sign out ({user?.name || "User"})</span>
            )}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          "hidden md:flex h-screen border-r border-border flex-col shrink-0 z-20 overflow-hidden transition-[width] duration-150 ease-out",
          isSidebarCollapsed ? "w-[52px]" : "w-[240px]"
        )}
      >
        {sidebarContent(false)}
      </aside>

      <Sheet open={isMobileMenuOpen} onOpenChange={(open) => !open && closeMobileMenu()}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[280px] max-w-[80vw] p-0 border-r border-border bg-surface-l1 md:hidden"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          {sidebarContent(true)}
        </SheetContent>
      </Sheet>

      <ShortcutsModal isOpen={isShortcutsOpen} onClose={closeShortcuts} />
    </>
  );
}
