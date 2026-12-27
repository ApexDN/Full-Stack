import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { fail } from '../utils/response.js';

export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return fail(res, 'Not authenticated', 401);
    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) return fail(res, 'User not found or inactive', 401);
    req.user = user;
    next();
  } catch (err) {
    return fail(res, 'Invalid or expired token', 401);
  }
}

function normalizeRole(role) {
  if (role === 'member' || role === 'member') return 'member';
  return role;
}

export const allowRoles = (...roles) => (req, res, next) => {
  const role = normalizeRole(req.user?.role);
  const allowed = roles.map(normalizeRole);
  // legacy compatibility
  if (allowed.includes('member')) {
    if (role === 'member' || role === 'member') { next(); return; }
  }
  if (!req.user || !allowed.includes(role)) {
    return fail(res, 'You do not have permission to perform this action', 403);
  }
  next();
};
