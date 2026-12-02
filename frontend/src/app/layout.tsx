import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Taskure — Personal Project Workspace",
    template: "%s · Taskure",
  },
  description: "Personal project workspace for managing your projects",
  icons: {
    icon: "/taskurelogo.webp",
  },
};

import { ThemeProvider } from "@/components/providers/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "sonner";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="graphite"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased font-sans">
        <ThemeProvider>
          <QueryProvider>
            <TooltipProvider delayDuration={300}>
              {children}
            </TooltipProvider>
            <Toaster
              position="bottom-right"
              theme="dark"
              richColors
              closeButton
              toastOptions={{
                style: {
                  background: "var(--surface-l5, #2b2f3d)",
                  border: "1px solid var(--border-default, rgba(255, 255, 255, 0.09))",
                  color: "var(--text-primary, #ededed)",
                  fontSize: "13px",
                  borderRadius: "var(--radius-md, 8px)",
                  boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
                },
              }}
            />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
