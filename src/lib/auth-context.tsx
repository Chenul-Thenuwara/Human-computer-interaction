"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { onAuthChange, signOut, getUserProfile, createUserProfile } from "./firebase";
import { clearDraft } from "./design-draft";
import type { User } from "firebase/auth";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isDesigner: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isAdmin: false,
  isDesigner: false,
  logout: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDesigner, setIsDesigner] = useState(false);
  const router = useRouter();

  const handleLogout = useCallback(async () => {
    try {
      await signOut();
      localStorage.removeItem("loginTime");
      clearDraft();
      setUser(null);
      setIsAdmin(false);
      setIsDesigner(false);
      router.replace("/login");
    } catch (error) {
      console.error("Error signing out:", error);
      toast.error("You couldn't be signed out. Check your connection and try again.");
    }
  }, [router]);

  useEffect(() => {
    // Subscribe to auth state changes
    const unsubscribe = onAuthChange(async (user) => {
      if (user) {
        // User is signed in
        const loginTime = localStorage.getItem("loginTime");
        const now = Date.now();

        if (loginTime) {
          const timeDiff = now - parseInt(loginTime);
          const sevenDays = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

          if (timeDiff > sevenDays) {
            // Session expired after 7 days
            handleLogout();
            return;
          }
        } else {
          // Set login time if not already set
          localStorage.setItem("loginTime", now.toString());
        }

        let role: string | null = "user";
        try {
          const profile = await getUserProfile(user.uid);
          if (profile?.status === "inactive") {
            await handleLogout();
            setLoading(false);
            toast.error("Your account has been deactivated. Please contact an administrator.");
            return;
          }
          if (profile) {
            role = profile.role;
          } else {
            // Create a profile for accounts that predate the role system
            await createUserProfile(user.uid, user.email ?? "", user.displayName ?? undefined);
          }
        } catch (error) {
          // A Firestore error should not leave the app stuck on its loading screen
          console.warn("Could not load the user profile from Firestore:", error);
        }

        setIsAdmin(role === "admin");
        setIsDesigner(role === "designer");
        setUser(user);
      } else {
        // User is signed out
        setUser(null);
        setIsAdmin(false);
        setIsDesigner(false);
        localStorage.removeItem("loginTime");
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [handleLogout]);

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin, isDesigner, logout: handleLogout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
