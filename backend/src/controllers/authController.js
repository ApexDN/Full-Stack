import { User } from '../models/User.js';
import { signToken } from '../services/tokenService.js';
import { ok, fail } from '../utils/response.js';

export async function register(req, res) {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) return fail(res, 'name, email and password are required', 400);
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return fail(res, 'Email already registered', 409);
    // Public self-register is always attendee. Elevated roles are created by an
    // existing platform_admin/seed flow, never from public request body.
    const user = await User.create({ name, email, password, role: 'attendee', phone });
    const token = signToken(user);
    return ok(res, { token, user }, 'Registered successfully', 201);
  } catch (err) {
    return fail(res, err.message, 500);
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return fail(res, 'email and password are required', 400);
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !user.isActive) return fail(res, 'Invalid credentials', 401);
    const matched = await user.comparePassword(password);
    if (!matched) return fail(res, 'Invalid credentials', 401);
    const token = signToken(user);
    return ok(res, { token, user: user.toJSON() }, 'Logged in successfully');
  } catch (err) {
    return fail(res, err.message, 500);
  }
}

export async function me(req, res) {
  return ok(res, req.user, 'Current user');
}
