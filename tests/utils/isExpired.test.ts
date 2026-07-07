import { jwtDecode } from 'jwt-decode';
import isExpired, { isRefreshTokenExpired } from 'lib/utils/helpers/isExpired';
import Storage from 'lib/utils/helpers/Storage';

jest.mock('lib/utils/helpers/Storage');
jest.mock('jwt-decode');

const mockStorage = Storage as jest.Mocked<typeof Storage>;
const mockJwtDecode = jwtDecode as jest.MockedFunction<typeof jwtDecode>;

describe('isExpired', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return true when no token is provided', () => {
    mockStorage.getAccessToken.mockReturnValue(null);
    expect(isExpired()).toBe(true);
    expect(console.log).toHaveBeenCalledWith('No token');
  });

  it('should return true when token is actually expired', () => {
    const expiredToken = 'expired.token.here';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockStorage.getAccessToken.mockReturnValue(expiredToken);
    mockJwtDecode.mockReturnValue({
      exp: currentTime - 100, // Expired 100 seconds ago
      iat: currentTime - 3600,
    } as any);

    expect(isExpired()).toBe(true);
    expect(console.log).toHaveBeenCalledWith('Token is actually expired');
  });

  it('should return true when token is close to expiry (within 30 seconds)', () => {
    const token = 'token.here';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockStorage.getAccessToken.mockReturnValue(token);
    mockJwtDecode.mockReturnValue({
      exp: currentTime + 25, // 25 seconds until expiry (within 30s buffer)
      iat: currentTime - 3600,
    } as any);

    expect(isExpired()).toBe(true);
  });

  it('should return false when token is valid and not close to expiry', () => {
    const token = 'token.here';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockStorage.getAccessToken.mockReturnValue(token);
    mockJwtDecode.mockReturnValue({
      exp: currentTime + 3600, // 1 hour until expiry
      iat: currentTime - 3600,
    } as any);

    expect(isExpired()).toBe(false);
  });

  it('should return true when token decoding fails', () => {
    const token = 'invalid.token';
    
    mockStorage.getAccessToken.mockReturnValue(token);
    mockJwtDecode.mockImplementation(() => {
      throw new Error('Invalid token');
    });

    expect(isExpired()).toBe(true);
    expect(console.log).toHaveBeenCalledWith('Error decoding token:', expect.any(Error));
  });

  it('should use provided token parameter instead of Storage', () => {
    const providedToken = 'provided.token';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockJwtDecode.mockReturnValue({
      exp: currentTime + 3600,
      iat: currentTime - 3600,
    } as any);

    expect(isExpired(providedToken)).toBe(false);
    expect(mockStorage.getAccessToken).not.toHaveBeenCalled();
    expect(mockJwtDecode).toHaveBeenCalledWith(providedToken);
  });
});

describe('isRefreshTokenExpired', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return true when no refresh token is provided', () => {
    mockStorage.getRefreshToken.mockReturnValue(null);
    expect(isRefreshTokenExpired()).toBe(true);
    expect(console.log).toHaveBeenCalledWith('No refresh token');
  });

  it('should return true when refresh token is expired (with 1 day buffer)', () => {
    const token = 'expired.token';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockStorage.getRefreshToken.mockReturnValue(token);
    mockJwtDecode.mockReturnValue({
      exp: currentTime - 100, // Expired 100 seconds ago
      iat: currentTime - 3600,
    } as any);

    expect(isRefreshTokenExpired()).toBe(true);
  });

  it('should return true when refresh token expires within 1 day', () => {
    const token = 'token.here';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockStorage.getRefreshToken.mockReturnValue(token);
    mockJwtDecode.mockReturnValue({
      exp: currentTime + 43200, // Expires in 12 hours (within 1 day buffer)
      iat: currentTime - 3600,
    } as any);

    expect(isRefreshTokenExpired()).toBe(true);
  });

  it('should return false when refresh token is valid beyond 1 day', () => {
    const token = 'token.here';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockStorage.getRefreshToken.mockReturnValue(token);
    mockJwtDecode.mockReturnValue({
      exp: currentTime + 172800, // Expires in 2 days (beyond 1 day buffer)
      iat: currentTime - 3600,
    } as any);

    expect(isRefreshTokenExpired()).toBe(false);
  });

  it('should return true when refresh token decoding fails', () => {
    const token = 'invalid.token';
    
    mockStorage.getRefreshToken.mockReturnValue(token);
    mockJwtDecode.mockImplementation(() => {
      throw new Error('Invalid token');
    });

    expect(isRefreshTokenExpired()).toBe(true);
    expect(console.log).toHaveBeenCalledWith('Error decoding refresh token:', expect.any(Error));
  });

  it('should use provided token parameter instead of Storage', () => {
    const providedToken = 'provided.token';
    const currentTime = Math.floor(Date.now() / 1000);
    
    mockJwtDecode.mockReturnValue({
      exp: currentTime + 172800,
      iat: currentTime - 3600,
    } as any);

    expect(isRefreshTokenExpired(providedToken)).toBe(false);
    expect(mockStorage.getRefreshToken).not.toHaveBeenCalled();
    expect(mockJwtDecode).toHaveBeenCalledWith(providedToken);
  });
});
