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

  const sidebarContent = (isMobileView: boolean) => (
    <div className="flex flex-col h-full bg-surface-l1 text-theme-primary select-none">
      {/* Sidebar Header */}
      <div
        className={`h-[44px] border-b border-theme-subtle flex items-center shrink-0 ${
          !isMobileView && isSidebarCollapsed ? "justify-center" : "justify-between px-3.5"
        }`}
      >
        {!isMobileView && isSidebarCollapsed ? (
          <button
            type="button"
            onClick={toggleSidebar}
            onMouseEnter={() => setIsLogoHovered(true)}
            onMouseLeave={() => setIsLogoHovered(false)}
            className="w-[28px] h-[28px] rounded-[5px] flex items-center justify-center hover:bg-theme-hover transition-colors cursor-pointer"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            {isLogoHovered ? (
              <SidebarSimple className="w-[16px] h-[16px] text-theme-primary" />
            ) : (
              <Image
                src={logoSrc}
                alt="Taskure"
                width={24}
                height={24}
                className="w-[24px] h-[24px] object-contain"
              />
            )}
          </button>
        ) : (
          <>
            <Link href="/" onClick={() => isMobileView && closeMobileMenu()} className="flex items-center gap-2 min-w-0">
              <Image
                src={logoSrc}
                alt="Taskure"
                width={22}
                height={22}
                className="w-[22px] h-[22px] object-contain shrink-0"
              />
              <span className="text-[13px] font-semibold tracking-tight text-theme-primary whitespace-nowrap">
                Taskure
              </span>
            </Link>

            {isMobileView ? (
              <button
                type="button"
                onClick={closeMobileMenu}
                className="w-[28px] h-[28px] rounded-[5px] flex items-center justify-center text-theme-secondary hover:text-theme-primary hover:bg-theme-hover transition-colors shrink-0 cursor-pointer"
                aria-label="Close Mobile Navigation"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleSidebar}
                className="w-[24px] h-[24px] rounded-[5px] flex items-center justify-center text-theme-tertiary hover:text-theme-primary hover:bg-theme-hover transition-colors shrink-0 cursor-pointer"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <SidebarSimple className="w-[15px] h-[15px]" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Nav Items */}
      <div className="flex-1 p-2 space-y-0.5 overflow-y-auto overflow-x-hidden">
        {navItems.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobileView && closeMobileMenu()}
              title={!isMobileView && isSidebarCollapsed ? item.label : undefined}
              aria-label={!isMobileView && isSidebarCollapsed ? item.label : undefined}
              className={`h-[30px] rounded-[5px] flex items-center text-[13px] font-medium transition-colors ${
                !isMobileView && isSidebarCollapsed ? "w-[30px] justify-center mx-auto" : "w-full px-2.5 gap-2.5"
              } ${
                isActive
                  ? "bg-surface-l2 text-theme-primary font-medium border border-theme-subtle"
                  : "text-theme-secondary hover:text-theme-primary hover:bg-theme-hover"
              }`}
            >
              <Icon
                className={`w-[15px] h-[15px] shrink-0 ${
                  isActive ? "text-brand-accent" : "text-theme-secondary"
                }`}
              />
              {(isMobileView || !isSidebarCollapsed) && <span>{item.label}</span>}
            </Link>
          );
        })}

        {(isMobileView || !isSidebarCollapsed) && projects.length > 0 && (
          <div className="pt-4 px-2">
            <div className="text-[10px] font-mono text-theme-tertiary uppercase tracking-wider mb-1.5 px-1">
              Projects ({projects.length})
            </div>
            <div className="space-y-0.5">
              {projects.slice(0, 8).map((project) => {
                const isProjectActive = pathname.includes(`/projects/${project.id}`);

                return (
                  <Link
                    key={project.id}
                    href={getProjectNavUrl(project.id)}
                    onClick={() => isMobileView && closeMobileMenu()}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-[5px] text-[12px] truncate transition-colors ${
                      isProjectActive
                        ? "bg-surface-l2 text-theme-primary font-medium border border-theme-subtle"
                        : "text-theme-secondary hover:text-theme-primary hover:bg-theme-hover"
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: project.color || "#5e6ad2" }}
                    />
                    <span className="truncate">{project.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Utilities */}
      <div className="p-3 border-t border-theme-default space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (isMobileView) closeMobileMenu();
            openShortcuts();
          }}
          title={!isMobileView && isSidebarCollapsed ? "Shortcuts" : undefined}
          aria-label={!isMobileView && isSidebarCollapsed ? "Shortcuts" : undefined}
          className={`h-[36px] rounded-md flex items-center text-[13px] font-medium text-theme-secondary hover:text-theme-primary hover:bg-theme-elevated transition-colors ${
            !isMobileView && isSidebarCollapsed ? "w-[40px] justify-center" : "w-full px-3 justify-between"
          }`}
        >
          <span className={`flex items-center ${!isMobileView && isSidebarCollapsed ? "" : "gap-2.5"}`}>
            <Keyboard className="w-4 h-4 text-theme-secondary shrink-0" />
            {(isMobileView || !isSidebarCollapsed) && <span>Shortcuts</span>}
          </span>
          {(isMobileView || !isSidebarCollapsed) && (
            <kbd className="px-1.5 py-0.5 bg-theme-elevated border border-theme-subtle rounded-[4px] text-[10px] font-mono text-brand-accent font-semibold">
              ?
            </kbd>
          )}
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={handleSeed}
            disabled={seedDemoMutation.isPending}
            title={!isMobileView && isSidebarCollapsed ? "Seed Demo Data" : undefined}
            aria-label={!isMobileView && isSidebarCollapsed ? "Seed Demo Data" : undefined}
            className={`h-[36px] rounded-md flex items-center text-[13px] font-medium text-theme-secondary hover:text-theme-primary hover:bg-theme-elevated transition-colors disabled:opacity-50 ${
              !isMobileView && isSidebarCollapsed ? "w-[40px] justify-center" : "w-full px-3 gap-2.5"
            }`}
          >
            <Database className="w-4 h-4 text-theme-secondary shrink-0" />
            {(isMobileView || !isSidebarCollapsed) && (
              <span>{seedDemoMutation.isPending ? "Seeding..." : "Seed Demo Data"}</span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (isMobileView) closeMobileMenu();
            logout();
          }}
          title={!isMobileView && isSidebarCollapsed ? `Sign out (${user?.name || ""})` : undefined}
          aria-label="Sign out"
          className={`h-[36px] rounded-md flex items-center text-[13px] font-medium text-theme-secondary hover:text-semantic-danger hover:bg-theme-elevated transition-colors cursor-pointer ${
            !isMobileView && isSidebarCollapsed ? "w-[40px] justify-center" : "w-full px-3 gap-2.5"
          }`}
        >
          <SignOut className="w-4 h-4 shrink-0" />
          {(isMobileView || !isSidebarCollapsed) && (
            <span className="truncate">Sign out ({user?.name || "User"})</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (hidden on mobile md:flex) */}
      <aside
        className={`hidden md:flex h-screen border-r border-theme-subtle flex-col shrink-0 z-20 overflow-hidden transition-[width] duration-150 ease-out ${
          isSidebarCollapsed ? "w-[52px]" : "w-[240px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Off-Canvas Drawer Overlay (md:hidden) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex select-none">
          {/* Backdrop */}
          <div
            onClick={closeMobileMenu}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          />

          {/* Slide-out Drawer Panel */}
          <div className="relative w-[280px] max-w-[80vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent(true)}
          </div>
        </div>
      )}

      <ShortcutsModal isOpen={isShortcutsOpen} onClose={closeShortcuts} />
    </>
  );
}
