import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Profile } from "@/types/profile";
import { ensureProfile, fetchProfile } from "@/lib/profile";
import { useAuth } from "@/providers/AuthProvider";

type ProfileContextValue = {
  profile: Profile | null;
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    if (!session?.user.id) {
      setProfile(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      let data = await fetchProfile(session.user.id);
      if (!data) {
        data = await ensureProfile(session.user.id, session.user.phone);
      }
      setProfile(data);
    } catch (e) {
      console.warn("refreshProfile:", e);
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, [session?.user.id, session?.user.phone]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const value = useMemo(
    () => ({ profile, isLoading, refreshProfile }),
    [profile, isLoading, refreshProfile]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error("useProfile must be used within ProfileProvider");
  }
  return context;
}
