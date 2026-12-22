import { useCallback, useEffect, useMemo, useState } from "react";

import { AuthContext } from "./contexts";
import { endSession, loadUser } from "../../lib/auth";

// Who is signed in, for the whole app. Read it with useAuth().
export function AuthProvider({ children }) {
  // user: undefined while the saved session is being read, null = signed out
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState(null);

  // Reads the session again: at startup and right after signing in.
  const refreshUser = useCallback(async () => {
    setError(null);

    try {
      setUser(await loadUser());
    } catch (loadError) {
      // Cognito can't be reached; the saved session is kept for a retry.
      setError(loadError);
    }
  }, []);

  const removeUser = useCallback(async () => {
    await endSession();
    setUser(null);
  }, []);

  useEffect(() => {
    // The state changes after the session has been read, not synchronously.
    loadUser().then(setUser, setError);
  }, []);

  const value = useMemo(
    () => ({
      user,
      error,
      isLoading: user === undefined && !error,
      isAuthenticated: Boolean(user),
      refreshUser,
      removeUser,
    }),
    [user, error, refreshUser, removeUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
