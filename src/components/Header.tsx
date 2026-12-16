import { useState } from "react";
import { Menu, Plus, X, Zap, Crown } from "lucide-react";
import type { AppTab } from "../types";

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onStartFreeVideo: () => void;
  isPro: boolean;
  savedCount: number;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: "create", label: "Tạo Video" },
  { id: "ideas", label: "Thư Viện Ý Tưởng" },
  { id: "my-videos", label: "Video Của Tôi" },
  { id: "dashboard", label: "Dashboard" },
  { id: "pricing", label: "Nâng Cấp Pro" },
];

export function Header({
  activeTab,
  onSelectTab,
  onStartFreeVideo,
  isPro,
  savedCount,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (tab: AppTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#23232C] bg-[#0F0F0F]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark VidSale + Lightning */}
        <button
          type="button"
          onClick={() => handleNavClick("create")}
          className="flex items-center gap-0.5 text-2xl font-extrabold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-md"
          aria-label="VidSale - Trang chủ"
        >
          <span className="text-[#7C3AED]">Vid</span>
          <span className="text-[#EC4899]">Sale</span>
          <Zap className="ml-0.5 h-5 w-5 fill-[#FACC15] text-[#FACC15] -rotate-6" aria-hidden="true" />
        </button>

        {/* Zone 2: 5 Clean Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded ${
                  isActive ? "text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {item.label}
                {item.id === "my-videos" && savedCount > 0 && (
                  <span className="ml-1.5 font-mono text-xs tabular-nums text-zinc-500">
                    ({savedCount})
                  </span>
                )}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Yellow CTA + User Avatar */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartFreeVideo}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2 text-sm font-extrabold text-[#0F0F0F] transition-transform duration-150 hover:bg-[#FDE047] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Tạo Video Mới</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick(isPro ? "dashboard" : "pricing")}
            title={isPro ? "Tài khoản VidSale Pro" : "Tài khoản Miễn Phí — Bấm để xem gói Pro"}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#2F2F3D] bg-gradient-to-br from-[#7C3AED] to-[#EC4899] text-xs font-bold text-white shrink-0 transition-transform duration-150 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
          >
            <span>VN</span>
            {isPro && (
              <Crown
                className="absolute -top-1.5 -right-1.5 h-4 w-4 fill-[#FACC15] text-[#FACC15]"
                aria-label="Thành viên Pro"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-lg border border-[#282834] text-zinc-300 hover:text-white"
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#23232C] bg-[#141418] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#7C3AED]/15 text-white"
                    : "text-zinc-400 hover:bg-[#1E1E26] hover:text-white"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "my-videos" && savedCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-zinc-400">{savedCount}</span>
                )}
              </button>
            );
          })}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onStartFreeVideo();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2.5 text-sm font-extrabold text-[#0F0F0F]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tạo Video Mới</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
