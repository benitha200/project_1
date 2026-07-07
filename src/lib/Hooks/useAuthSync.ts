import { useEffect } from 'react';
import { useSetRecoilState } from 'recoil';
import { AuthState } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';

const useAuthSync = () => {
  const setAuthState = useSetRecoilState(AuthState);

  useEffect(() => {
    const syncAuthState = (isInitialCheck = false) => {
      const token = Storage.getAccessToken();
      const isAuthenticated = !!token;

      setAuthState((prevState) => {
        // On initial check, always update to set loading to false
        if (isInitialCheck) {
          return {
            ...prevState,
            isAuthenticated,
            user: isAuthenticated && !prevState.user ? prevState.user : prevState.user,
            loading: false, // Always set loading to false on initial check
          };
        }
        
        // Avoid updates when nothing changed to prevent re-render loops (e.g. after logout reset)
        if (prevState.isAuthenticated === isAuthenticated && (isAuthenticated ? !!prevState.user : true)) {
          return prevState;
        }
        return {
          ...prevState,
          isAuthenticated,
          user: isAuthenticated && !prevState.user ? prevState.user : prevState.user,
          loading: prevState.loading, // Keep existing loading state on subsequent checks
        };
      });
    };

    // Initial check - this will set loading to false after checking auth
    syncAuthState(true);
    
    // Subsequent checks (every 5 seconds) - don't change loading state
    const interval = setInterval(() => syncAuthState(false), 5000);
    const handleTokenRefresh = () => syncAuthState(false);
    const handleStorageChange = (e: StorageEvent) => {
      if (e?.key && (e.key.includes('token') || e.key.includes('auth'))) syncAuthState(false);
    };

    window.addEventListener('tokenRefreshed', handleTokenRefresh);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('tokenRefreshed', handleTokenRefresh);
      window.removeEventListener('storage', handleStorageChange);
    };
    // Intentionally empty: setAuthState is stable; avoid re-running after Recoil snapshot replace (e.g. logout)
  }, []);
};

export default useAuthSync;
