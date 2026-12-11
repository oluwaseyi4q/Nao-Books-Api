import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';

export const REFRESH_COOKIE = 'nao_refresh';

const ALGORITHMS = ['HS256'];

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: String(user._id),
    expiresIn: env.ACCESS_TOKEN_TTL,
    algorithm: 'HS256',
  });
}

export function signRefreshToken(user) {
  return jwt.sign({ v: user.tokenVersion }, env.JWT_REFRESH_SECRET, {
    subject: String(user._id),
    expiresIn: `${env.REFRESH_TOKEN_DAYS}d`,
    algorithm: 'HS256',
  });
}

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ALGORITHMS });

export const verifyRefreshToken = (token) =>
  jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ALGORITHMS });

// Cross-site cookies need SameSite=None + Secure (production is HTTPS).
const baseCookie = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  path: '/api/v1/auth',
};

export const refreshCookieOptions = {
  ...baseCookie,
  maxAge: env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
};

// No maxAge here: it would override the expiry that clearCookie sets.
export const clearCookieOptions = { ...baseCookie };
