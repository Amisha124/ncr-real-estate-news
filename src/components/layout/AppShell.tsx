"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { usePreferences } from "@/context/PreferencesContext";
import { Header } from "@/components/layout/Header";
import { LeftSidebar } from "@/components/layout/LeftSidebar";
import { Footer } from "@/components/layout/Footer";

export function TopChrome() {
    const pathname = usePathname();
    const { isDistractionFree } = usePreferences();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    if (pathname.startsWith("/article/") && isDistractionFree) {
        return null;
    }

  return (
    <>
      <Header
        mobileSidebarOpen={mobileSidebarOpen}
        onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
      />

      {/* Mobile / Tablet Slide-over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            <LeftSidebar onNavigate={() => setMobileSidebarOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

export function DesktopSidebarChrome() {
  const pathname = usePathname();
  const { isDistractionFree } = usePreferences();

  if (pathname.startsWith("/article/") && isDistractionFree) {
    return null;
  }

  return (
    <aside className="hidden lg:block w-60 shrink-0 sticky top-16 h-[calc(100vh-4rem)]">
      <LeftSidebar />
    </aside>
  );
}

export function BottomChrome() {
  const pathname = usePathname();
  const { isDistractionFree } = usePreferences();

  if (pathname.startsWith("/article/") && isDistractionFree) {
    return null;
  }

  return <Footer />;
}

