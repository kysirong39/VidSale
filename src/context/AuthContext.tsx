import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  auth,
  db,
  facebookProvider,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from "../firebase";
import type { SavedVideo } from "../types";
import { normalizeVideoDuration, normalizeVideoFormat } from "../data/mockData";
import { useLanguage } from "../i18n/LanguageContext";

export interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  cloudSyncedCount: number;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithFacebook: () => Promise<boolean>;
  logout: () => Promise<void>;
  syncVideoToCloud: (video: SavedVideo) => Promise<void>;
  deleteVideoFromCloud: (videoId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  authLoading: false,
  authError: null,
  cloudSyncedCount: 0,
  clearAuthError: () => {},
  signInWithGoogle: async () => false,
  signInWithFacebook: async () => false,
  logout: async () => {},
  syncVideoToCloud: async () => {},
  deleteVideoFromCloud: async () => {},
});

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return cleaned || `vid_${Date.now()}`;
}

function sanitizeOptionalUrl(raw: string | undefined, maxLen: number): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed.slice(0, maxLen);
  }
  return "";
}

function resolveProviderName(user: User): "google" | "facebook" | "other" {
  const ids = user.providerData.map((p) => p.providerId);
  if (ids.includes("facebook.com")) return "facebook";
  if (ids.includes("google.com")) return "google";
  return "other";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { lang, tr } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSyncedCount, setCloudSyncedCount] = useState(0);

  const upsertUserProfile = useCallback(
    async (u: User, preferredLang: "vi" | "en") => {
      if (!u.emailVerified) {
        // Firestore rules enforce verified email on writes; skip cloud write gracefully if unverified
        return;
      }
      const userPath = `users/${u.uid}`;
      const userRef = doc(db, "users", u.uid);
      try {
        const snap = await getDoc(userRef);
        const safeEmail = (u.email || "").slice(0, 254);
        const safeDisplayName = (
          u.displayName ||
          (safeEmail ? safeEmail.split("@")[0] : "Thành viên AI")
        ).slice(0, 120);
        const safePhoto = sanitizeOptionalUrl(u.photoURL || "", 1024);
        const provider = resolveProviderName(u);

        if (snap.exists()) {
          await updateDoc(userRef, {
            email: safeEmail,
            displayName: safeDisplayName,
            photoURL: safePhoto,
            provider,
            preferredLang,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            uid: u.uid,
            email: safeEmail,
            displayName: safeDisplayName,
            photoURL: safePhoto,
            provider,
            preferredLang,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Load count of user's cloud-saved videos (capped at 50)
        const videosRef = collection(db, "users", u.uid, "videos");
        const videosSnap = await getDocs(query(videosRef, limit(50)));
        setCloudSyncedCount(videosSnap.size);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, userPath);
        } catch {
          // Non-fatal during background profile sync
        }
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void upsertUserProfile(nextUser, lang);
      } else {
        setCloudSyncedCount(0);
      }
    });
    return () => unsubscribe();
  }, [upsertUserProfile, lang]);

  const mapAuthError = (err: unknown, providerLabel: "Gmail" | "Facebook"): string => {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: string }).code || "")
        : "";

    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return tr(
        "Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.",
        "You closed the sign-in popup before completing authentication."
      );
    }
    if (code === "auth/popup-blocked") {
      return tr(
        "Trình duyệt đang chặn cửa sổ bật lên (Popup). Vui lòng cho phép Popup rồi thử lại.",
        "Your browser blocked the sign-in popup. Please allow popups and try again."
      );
    }
    if (code === "auth/operation-not-allowed") {
      if (providerLabel === "Facebook") {
        return tr(
          "Đăng nhập Facebook chưa được bật trên Firebase Console. Vào Firebase Console → Authentication → Sign-in method → bật Facebook (nhập Facebook App ID & App Secret).",
          "Facebook Sign-In is not enabled yet in Firebase Console. Go to Firebase Console → Authentication → Sign-in method → enable Facebook (add App ID & App Secret)."
        );
      }
      return tr(
        "Phương thức đăng nhập này chưa được bật trong Firebase Console.",
        "This sign-in provider is not enabled in Firebase Console."
      );
    }
    if (code === "auth/account-exists-with-different-credential") {
      return tr(
        "Email này đã được đăng ký bằng phương thức khác (Gmail hoặc Facebook). Vui lòng đăng nhập bằng phương thức ban đầu.",
        "An account with this email already exists using another sign-in provider. Please sign in with your original provider."
      );
    }
    if (code === "auth/unauthorized-domain") {
      return tr(
        "Tên miền hiện tại chưa được thêm vào Authorized Domains trong Firebase Authentication.",
        "This domain is not yet listed under Authorized Domains in Firebase Authentication."
      );
    }
    const rawMsg = err instanceof Error ? err.message : "";
    return rawMsg || tr("Không thể đăng nhập lúc này. Vui lòng thử lại.", "Sign-in failed. Please try again.");
  };

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      setAuthError(mapAuthError(err, "Gmail"));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [lang]);

  const signInWithFacebook = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, facebookProvider);
      return true;
    } catch (err) {
      setAuthError(mapAuthError(err, "Facebook"));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [lang]);

  const logout = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setCloudSyncedCount(0);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const syncVideoToCloud = useCallback(
    async (video: SavedVideo) => {
      if (!authReady || !user || !user.emailVerified) return;
      const docId = sanitizeDocId(video.id);
      const docPath = `users/${user.uid}/videos/${docId}`;
      const videoRef = doc(db, "users", user.uid, "videos", docId);
      try {
        const snap = await getDoc(videoRef);
        const safeFormat = normalizeVideoFormat(video.style);
        const safeDuration = Math.min(300, Math.max(15, Math.round(normalizeVideoDuration(video.duration))));
        const safeSceneCount = Math.min(20, Math.max(1, video.scenes.length || 1));

        const commonPayload = {
          title: (video.productName || "Video AI").slice(0, 240),
          format: safeFormat,
          aspectRatio: video.aspectRatio || "9:16",
          duration: safeDuration,
          avatarName: (video.avatarName || "Linh Anh").slice(0, 80),
          voiceName: (video.voice || "Giọng Nữ Miền Bắc").slice(0, 100),
          thumbnailUrl: sanitizeOptionalUrl(video.thumbnailUrl, 1500),
          sourceUrl: sanitizeOptionalUrl(video.productSnapshot?.link, 1500),
          price: (video.price || "").slice(0, 80),
          sceneCount: safeSceneCount,
          updatedAt: serverTimestamp(),
        };

        if (snap.exists()) {
          await updateDoc(videoRef, commonPayload);
        } else {
          await setDoc(videoRef, {
            id: docId,
            userId: user.uid,
            ...commonPayload,
            createdAt: serverTimestamp(),
          });
          setCloudSyncedCount((c) => c + 1);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, docPath);
        } catch {
          // Non-fatal cloud sync fallback; local copy remains intact
        }
      }
    },
    [authReady, user]
  );

  const deleteVideoFromCloud = useCallback(
    async (videoId: string) => {
      if (!authReady || !user || !user.emailVerified) return;
      const docId = sanitizeDocId(videoId);
      const docPath = `users/${user.uid}/videos/${docId}`;
      try {
        await deleteDoc(doc(db, "users", user.uid, "videos", docId));
        setCloudSyncedCount((c) => Math.max(0, c - 1));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, docPath);
        } catch {
          // Non-fatal
        }
      }
    },
    [authReady, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authLoading,
        authError,
        cloudSyncedCount,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithFacebook,
        logout,
        syncVideoToCloud,
        deleteVideoFromCloud,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
