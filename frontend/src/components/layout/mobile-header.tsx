"use client";

import Link from "next/link";
import Image from "next/image";
import { SidebarSimple, Kanban, Plus } from "@phosphor-icons/react";
import { useUIStore } from "@/store/use-ui-store";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";

interface MobileHeaderProps {
  title?: string;
  onOpenCreateProject?: () => void;
}

export function MobileHeader({ onOpenCreateProject }: MobileHeaderProps) {
  const toggleMobileMenu = useUIStore((s) => s.toggleMobileMenu);
  const { theme } = useTheme();
  const logoSrc = theme === "light" ? "/logotaskureblack.webp" : "/logotaskurewhite.webp";

  return (
    <header className="h-11 px-3 border-b border-border bg-surface-l1 flex items-center justify-between shrink-0 md:hidden z-30 select-none">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={toggleMobileMenu}
          className="-ml-1 text-muted-foreground hover:text-foreground"
          aria-label="Open Navigation Menu"
          title="Open Menu"
        >
          <SidebarSimple className="size-4" />
        </Button>

        <Link href="/" className="flex items-center gap-1.5 shrink-0" aria-label="Go Home">
          <Image
            src={logoSrc}
            alt="Taskure"
            width={24}
            height={24}
            className="size-6 scale-[1.6] object-contain shrink-0"
          />
        </Link>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Button asChild variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground">
          <Link href="/projects" title="Browse All Projects">
            <Kanban />
            <span>Projects</span>
          </Link>
        </Button>
        {onOpenCreateProject && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onOpenCreateProject}
            className="text-muted-foreground hover:text-foreground"
            title="Create Project"
            aria-label="Create Project"
          >
            <Plus />
          </Button>
        )}
      </div>
    </header>
  );
}
