import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens.js';

const BCRYPT_COST = 12;
// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('nao-books-dummy-password', BCRYPT_COST);

const SESSION_EXPIRED = () => new AppError(401, 'REFRESH_INVALID', 'Session expired. Please log in again.');

function issueSession(user) {
  return {
    user,
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
  };
}

export async function register({ name, email, password, role }) {
  if (await User.exists({ email })) {
    throw AppError.conflict('An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({ name, email, passwordHash, role });
  return issueSession(user);
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  return issueSession(user);
}

export async function refresh(token) {
  if (!token) throw SESSION_EXPIRED();

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw SESSION_EXPIRED();
  }

  const user = await User.findById(payload.sub);
  if (!user || user.tokenVersion !== payload.v) throw SESSION_EXPIRED();

  return issueSession(user);
}

// Best effort: bumping tokenVersion revokes every refresh token for this user.
export async function logout(token) {
  if (!token) return;
  try {
    const payload = verifyRefreshToken(token);
    await User.updateOne({ _id: payload.sub, tokenVersion: payload.v }, { $inc: { tokenVersion: 1 } });
  } catch {
    // invalid or expired token: nothing to revoke
  }
}

export async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw AppError.notFound('User not found');
  return user;
}

export async function updateUser(id, patch) {
  const user = await User.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true });
  if (!user) throw AppError.notFound('User not found');
  return user;
}
