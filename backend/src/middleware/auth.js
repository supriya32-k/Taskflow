import { verifyAuthToken } from '../services/authService.js';
import { ApiError } from '../utils/ApiError.js';

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const apiKey = req.headers['x-api-key'];
  if (apiKey && typeof apiKey === 'string') {
    return apiKey.trim();
  }
  return null;
}

export async function requireAuth(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      throw new ApiError(401, 'Authentication required. Please provide a Bearer token.');
    }

    const authContext = await verifyAuthToken(token);
    req.userId = authContext.userId;
    req.user = authContext.user;
    req.authType = authContext.authType;
    next();
  } catch (error) {
    next(error);
  }
}
