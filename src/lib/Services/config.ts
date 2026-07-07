import axios from 'axios';
import keys from 'lib/utils/configs/keys';
import Storage from 'lib/utils/helpers/Storage';
import isExpired, { isRefreshTokenExpired } from 'lib/utils/helpers/isExpired';
import { devLog } from 'lib/utils/helpers/logger';
import ENDPOINTS from './endpoints';

const baseURL = keys.DEFAULT_API;

const Axios = axios.create({ baseURL, withCredentials: false });

Axios.defaults.baseURL = baseURL as string;
Axios.defaults.headers.post.Accept = 'application/json';

let isRefreshing = false;
let failedQueue: Array<{ resolve: Function; reject: Function }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  
  failedQueue = [];
};

const refreshToken = async () => {
  const refreshToken = Storage.getRefreshToken();
  
  if (!refreshToken || isRefreshTokenExpired(refreshToken)) {
    devLog('Refresh token is missing or expired');
    return Promise.reject(new Error('Refresh token is missing or expired'));
  }
  
  try {
    const response = await Axios.post(ENDPOINTS.REFRESH, {
      refresh: refreshToken,
    });
    if (response.status === 200) {
      return Promise.resolve(response);
    }
  } catch (error) {
    console.error('Error refreshing token:', error);
    return Promise.reject(error);
  }
  return Promise.reject(new Error('Failed to refresh token'));
};

Axios.interceptors.request.use(async (config) => {
  const isAuthEndpoint = config.url === ENDPOINTS.LOGIN || 
                        config.url === ENDPOINTS.REFRESH || 
                        config.url === ENDPOINTS.LOG_OUT;
  
  // For auth endpoints, ensure no Authorization header is set
  if (isAuthEndpoint) {
    delete config.headers.Authorization;
    return config;
  }
  
  // For all other endpoints, check if user is authenticated
  const token = Storage.getAccessToken();
  if (!token) {
    devLog('No access token found, redirecting to login');
    Storage.removeAccessToken();
    Storage.removeRefreshToken();
    if (typeof window !== 'undefined') {
      const userEmail = Storage.get(keys.USER_EMAIL) || '';
      window.location.href = `/?autoLogin=true&email=${encodeURIComponent(userEmail)}`;
    }
    return Promise.reject(new Error('No access token - user not authenticated'));
  }
  
  const tokenExpired = isExpired(token);

  // Add the token to the request
  config.headers.Authorization = `Bearer ${token}`;
  
  // Check if token is expired and refresh if needed (but not for auth endpoints)
  if (tokenExpired) {
    if (isRefreshing) {
      // If already refreshing, queue this request
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((newToken) => {
        config.headers.Authorization = `Bearer ${newToken}`;
        return config;
      }).catch((err) => {
        return Promise.reject(err);
      });
    }

    isRefreshing = true;
    devLog('Token is expired, attempting refresh for:', config.url);
    
    try {
      const res = await refreshToken();
      const { data } = res;
      const newToken = data.access;
      Storage.setAccessToken(newToken);
      Storage.setRefreshToken(data.refresh);
      config.headers.Authorization = `Bearer ${newToken}`;
      devLog('Token refreshed successfully');
      
      // Trigger a custom event to notify components about token refresh
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tokenRefreshed', { 
          detail: { newToken } 
        }));
      }
      
      processQueue(null, newToken);
      isRefreshing = false;
    } catch (error) {
      console.error('Token refresh failed:', error);
      Storage.removeAccessToken();
      Storage.removeRefreshToken();
      
      processQueue(error, null);
      isRefreshing = false;
      
      // Redirect to login when refresh fails (refresh token expired)
      devLog('Refresh token expired, redirecting to login');
      if (typeof window !== 'undefined') {
        const userEmail = Storage.get(keys.USER_EMAIL) || '';
        window.location.href = `/?autoLogin=true&email=${encodeURIComponent(userEmail)}`;
      }
      
      return Promise.reject();
    }
  }

  return config;
},
  (error) => {
    Storage.removeAccessToken();
    Storage.removeRefreshToken();
    return Promise.reject(error);
  },
);

export default Axios;
