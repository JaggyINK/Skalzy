import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { refreshLeague, type SocialError } from "../../services/social";
import { isSupabaseConfigured } from "../../services/supabase/config";
import { useAccount } from "../../store/accountStore";
import { useSocial } from "../../store/socialStore";

/** Ligue de la semaine : dernière réponse gardée (hors ligne) et rechargement à chaque affichage de l'écran. */
export function useLeague() {
  const signedIn = useAccount((s) => s.userId !== null);
  const demo = useSocial((s) => s.demo);
  const league = useSocial((s) => s.league);
  const fetchedAt = useSocial((s) => s.leagueAt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SocialError | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const result = await refreshLeague();
    setLoading(false);
    setError(result.ok ? null : result.error);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (signedIn && !demo) void refresh();
    }, [signedIn, demo, refresh]),
  );

  const mode: "guest" | "unconfigured" | "account" = demo || signedIn ? "account" : isSupabaseConfigured ? "guest" : "unconfigured";
  return { mode, league: mode === "account" ? league : null, fetchedAt, loading, error, refresh };
}
