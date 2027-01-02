import { useState } from "react";
import { Crown, Globe, LogIn, Menu, Plus, X, Zap } from "lucide-react";
import type { AppTab } from "../types";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../context/AuthContext";

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onStartFreeVideo: () => void;
  onOpenAuthModal: () => void;
  isPro: boolean;
  savedCount: number;
}

export function Header({
  activeTab,
  onSelectTab,
  onStartFreeVideo,
  onOpenAuthModal,
  isPro,
  savedCount,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, setLang, tr } = useLanguage();
  const { user } = useAuth();

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: "create", label: tr("Tạo Video", "Create") },
    { id: "ideas", label: tr("Ý Tưởng", "Ideas") },
    { id: "my-videos", label: tr("Video Của Tôi", "My Videos") },
    { id: "dashboard", label: tr("Thống Kê", "Analytics") },
    { id: "pricing", label: tr("Nâng Cấp Pro", "Pro") },
  ];

  const handleNavClick = (tab: AppTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  const userInitials = user
    ? (user.displayName || user.email || "VS").trim().slice(0, 2).toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-40 border-b border-[#23232C] bg-[#0F0F0F]/94 backdrop-blur-md">
      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick("create")}
          className="flex items-center gap-0.5 text-xl sm:text-2xl font-extrabold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-md cursor-pointer"
          aria-label="VidSale"
        >
          <span className="text-[#7C3AED]">Vid</span>
          <span className="text-[#EC4899]">Sale</span>
          <Zap
            className="ml-1 h-4 w-4 sm:h-5 sm:w-5 fill-[#FACC15] text-[#FACC15] -rotate-6 shrink-0"
            aria-hidden="true"
          />
        </button>

        {/* Zone 2: Clean Single-Line Typography Navigation (visible from lg+) */}
        <nav
          className="hidden lg:flex items-center gap-6"
          aria-label={tr("Điều hướng chính", "Main navigation")}
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded ${
                  isActive ? "text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {item.label}
                {item.id === "my-videos" && savedCount > 0 && (
                  <span className="ml-1 font-mono text-xs tabular-nums text-zinc-500">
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

        {/* Zone 3: Compact Language Toggle + Account + Primary Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Compact 1-tap VI / EN language toggle */}
          <button
            type="button"
            onClick={() => setLang(lang === "vi" ? "en" : "vi")}
            title={tr("Chuyển sang tiếng Anh (EN)", "Switch to Vietnamese (VI)")}
            aria-label={tr("Chuyển đổi ngôn ngữ Việt / Anh", "Toggle Vietnamese / English")}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#2B2B39] bg-[#14141B] px-2.5 text-xs font-bold text-zinc-300 hover:border-[#7C3AED] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#A78BFA] shrink-0" />
            <span className="font-mono">{lang.toUpperCase()}</span>
          </button>

          {/* Primary Action: New Video (visible on both mobile & desktop) */}
          <button
            type="button"
            onClick={onStartFreeVideo}
            title={tr("Tạo Video Mới", "Create New Video")}
            aria-label={tr("Tạo Video Mới", "Create New Video")}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-2.5 sm:px-3.5 text-xs font-extrabold text-[#0F0F0F] transition-transform duration-150 hover:bg-[#FDE047] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden sm:inline">{tr("Tạo Mới", "New Video")}</span>
          </button>

          {/* Account Avatar or Compact Sign-In */}
          {user ? (
            <button
              type="button"
              onClick={onOpenAuthModal}
              title={user.displayName || user.email || tr("Tài khoản", "Account")}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#3B3359] bg-gradient-to-br from-[#7C3AED] to-[#EC4899] text-xs font-bold text-white shrink-0 transition-transform duration-150 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span>{userInitials}</span>
              )}
              {isPro && (
                <Crown
                  className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 fill-[#FACC15] text-[#FACC15]"
                  aria-label="Pro"
                />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#343446] bg-[#16161F] px-3 text-xs font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#A78BFA]" />
              <span>{tr("Đăng nhập", "Sign In")}</span>
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#282834] text-zinc-300 hover:text-white cursor-pointer"
            aria-label={mobileOpen ? tr("Đóng menu", "Close menu") : tr("Mở menu", "Open menu")}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#23232C] bg-[#141418] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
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

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onStartFreeVideo();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2.5 text-sm font-extrabold text-[#0F0F0F] cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>{tr("Tạo Video Mới", "Create New Video")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuthModal();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#343446] bg-[#1C1C26] px-4 py-2.5 text-xs font-bold text-zinc-200 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#A78BFA]" />
              <span>
                {user
                  ? `${user.displayName || user.email} · ${tr("Tài khoản", "Account")}`
                  : tr("Đăng ký bằng Gmail / Facebook", "Sign Up with Gmail / Facebook")}
              </span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
