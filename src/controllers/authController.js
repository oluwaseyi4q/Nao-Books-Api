import * as authService from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { REFRESH_COOKIE, clearCookieOptions, refreshCookieOptions } from '../utils/tokens.js';

function sendSession(res, session, status = 200) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, refreshCookieOptions);
  res.status(status).json({ data: { user: session.user, accessToken: session.accessToken } });
}

export const register = asyncHandler(async (req, res) => {
  sendSession(res, await authService.register(req.valid.body), 201);
});

export const login = asyncHandler(async (req, res) => {
  sendSession(res, await authService.login(req.valid.body));
});

export const refresh = asyncHandler(async (req, res) => {
  try {
    sendSession(res, await authService.refresh(req.cookies?.[REFRESH_COOKIE]));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
  res.status(204).end();
});
