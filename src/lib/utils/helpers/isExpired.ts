import { jwtDecode } from 'jwt-decode';
import Storage from './Storage';
import { devLog } from './logger';

interface TokenType {
  exp: number;
  iat: number;
}

const isExpired = (token = Storage.getAccessToken()) => {
  if (!token) {
    devLog('No token');
    return true;
  }
  try {
    const decoded: TokenType = jwtDecode(token);
    const currentTime = Date.now() / 1000;
    
    // Check if token is actually expired (past its expiry time)
    const isActuallyExpired = decoded.exp < currentTime;
    if (isActuallyExpired) {
      devLog('Token is actually expired');
      return true;
    }
    
    // Calculate time until expiry (this is the only reliable metric)
    const timeUntilExpiry = decoded.exp - currentTime; // Seconds until expiry
    
    // Use fixed buffer time since backend iat timestamps are unreliable
    const bufferTime = 30; // 30 seconds buffer before expiry
    
    // Only refresh when token is close to expiry (within 30 seconds)
    return timeUntilExpiry <= bufferTime;
  } catch (error) {
    devLog('Error decoding token:', error);
    return true;
  }
};

const isRefreshTokenExpired = (token = Storage.getRefreshToken()) => {
  if (!token) {
    devLog('No refresh token');
    return true;
  }
  try {
    const decoded: TokenType = jwtDecode(token);
    const currentTime = Date.now() / 1000;
    
    // Check if refresh token is expired with a 1-day buffer
    // This gives us time to handle refresh token expiration gracefully
    return decoded.exp < currentTime + 86400; // 1 day buffer
  } catch (error) {
    devLog('Error decoding refresh token:', error);
    return true;
  }
};

export { isRefreshTokenExpired };
export default isExpired;