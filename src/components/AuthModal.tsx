import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Loader2,
  LogOut,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

export function AuthModal({ open, onClose, onSuccessToast }: AuthModalProps) {
  const {
    user,
    authLoading,
    authError,
    cloudSyncedCount,
    clearAuthError,
    signInWithGoogle,
    signInWithFacebook,
    logout,
  } = useAuth();
  const { tr } = useLanguage();
  const [mode, setMode] = useState<"signup" | "signin">("signup");

  if (!open) return null;

  const handleGoogle = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      onSuccessToast?.(
        tr(
          "Đăng nhập bằng Gmail thành công! Video của bạn sẽ tự động đồng bộ đám mây.",
          "Signed in with Gmail! Your videos will automatically sync to the cloud."
        )
      );
      onClose();
    }
  };

  const handleFacebook = async () => {
    const ok = await signInWithFacebook();
    if (ok) {
      onSuccessToast?.(
        tr(
          "Đăng nhập bằng Facebook thành công!",
          "Signed in with Facebook!"
        )
      );
      onClose();
    }
  };

  const handleLogout = async () => {
    await logout();
    onSuccessToast?.(tr("Đã đăng xuất khỏi tài khoản.", "Signed out successfully."));
    onClose();
  };

  const providerLabel = user?.providerData.some((p) => p.providerId === "facebook.com")
    ? "Facebook"
    : "Gmail (Google)";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => {
        clearAuthError();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#2F2F42] bg-[#16161E] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#252534] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#EC4899]">
              <Zap className="h-5 w-5 fill-[#FACC15] text-[#FACC15]" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-extrabold text-white">
                {user
                  ? tr("Tài Khoản VidSale", "VidSale Account")
                  : mode === "signup"
                    ? tr("Đăng Ký Tài Khoản Miễn Phí", "Create Your Free Account")
                    : tr("Đăng Nhập Tài Khoản", "Sign In to Your Account")}
              </h2>
              <p className="text-xs text-zinc-400">
                {user
                  ? tr("Đã kết nối đồng bộ đám mây", "Cloud sync connected")
                  : tr(
                      "Lưu lịch sử video & đồng bộ mọi thiết bị chỉ trong 1 chạm",
                      "Save video history & sync across devices in 1 click"
                    )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              clearAuthError();
              onClose();
            }}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#232330] hover:text-white cursor-pointer"
            aria-label={tr("Đóng", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {user ? (
          /* Signed-in Profile View */
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-xl border border-[#2B2B3C] bg-[#111117] p-4">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover border-2 border-[#7C3AED]"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#EC4899] text-base font-bold text-white">
                  {(user.displayName || user.email || "U").slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">
                  {user.displayName || tr("Thành viên AI", "AI Member")}
                </p>
                {user.email && (
                  <p className="truncate text-xs text-zinc-400">{user.email}</p>
                )}
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-emerald-400 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {tr("Đăng nhập qua", "Signed in with")} {providerLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#262636] bg-[#12121A] p-3.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <Cloud className="h-4 w-4 text-[#A78BFA]" />
                <span>{tr("Video đã đồng bộ đám mây", "Cloud-synced videos")}</span>
              </div>
              <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                {cloudSyncedCount}
              </span>
            </div>

            {!user.emailVerified && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 leading-relaxed">
                {tr(
                  "Tài khoản hiện chưa xác minh email nên video vẫn được lưu an toàn trên thiết bị này.",
                  "Your account email is not verified yet, so videos are safely stored locally on this device."
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer disabled:opacity-60"
            >
              {authLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span>{tr("Đăng Xuất", "Sign Out")}</span>
            </button>
          </div>
        ) : (
          /* Sign Up / Sign In View */
          <div className="space-y-4">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#272736] bg-[#101016] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  clearAuthError();
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "signup"
                    ? "bg-[#7C3AED] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tr("Đăng Ký Mới", "Sign Up")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  clearAuthError();
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "signin"
                    ? "bg-[#7C3AED] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tr("Đăng Nhập", "Sign In")}
              </button>
            </div>

            {/* Gmail (Google) Button */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={authLoading}
              className="w-full flex items-center justify-center gap-3 rounded-xl bg-white px-4 py-3.5 text-sm font-bold text-[#111116] hover:bg-zinc-100 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {authLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-zinc-700" />
              ) : (
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
              )}
              <span>
                {mode === "signup"
                  ? tr("Đăng ký nhanh bằng Gmail (Google)", "Sign up with Gmail (Google)")
                  : tr("Đăng nhập bằng Gmail (Google)", "Sign in with Gmail (Google)")}
              </span>
            </button>

            {/* Facebook Button */}
            <button
              type="button"
              onClick={handleFacebook}
              disabled={authLoading}
              className="w-full flex items-center justify-center gap-3 rounded-xl bg-[#1877F2] px-4 py-3.5 text-sm font-bold text-white hover:bg-[#166FE5] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {authLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-white" />
              ) : (
                <svg className="h-5 w-5 shrink-0 fill-white" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.269h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
                </svg>
              )}
              <span>
                {mode === "signup"
                  ? tr("Đăng ký nhanh bằng Facebook", "Sign up with Facebook")
                  : tr("Đăng nhập bằng Facebook", "Sign in with Facebook")}
              </span>
            </button>

            {authError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{authError}</p>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-[#242432] bg-[#111118] p-3 text-[11px] text-zinc-400 leading-relaxed">
              <ShieldCheck className="h-4 w-4 text-[#A78BFA] shrink-0 mt-0.5" />
              <span>
                {tr(
                  "Xác thực an toàn qua Firebase Authentication. Chúng tôi không bao giờ đăng bài hay truy cập dữ liệu riêng tư trên tài khoản Gmail/Facebook của bạn.",
                  "Secured via Firebase Authentication. We never post or access private data on your Gmail or Facebook account."
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
