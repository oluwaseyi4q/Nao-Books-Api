import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

function readBearer(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

function decode(token) {
  try {
    const payload = verifyAccessToken(token);
    return { id: payload.sub, role: payload.role };
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Access token expired');
    }
    throw new AppError(401, 'TOKEN_INVALID', 'Invalid access token');
  }
}

export function requireAuth(req, res, next) {
  const token = readBearer(req);
  if (!token) return next(AppError.unauthorized('Missing access token'));
  try {
    req.user = decode(token);
    next();
  } catch (err) {
    next(err);
  }
}

// Attaches req.user when a valid token is sent, but never blocks the request.
export function optionalAuth(req, res, next) {
  const token = readBearer(req);
  if (token) {
    try {
      req.user = decode(token);
    } catch {
      // ignore: treat as a guest
    }
  }
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(AppError.unauthorized());
  if (!roles.includes(req.user.role)) return next(AppError.forbidden());
  next();
};
