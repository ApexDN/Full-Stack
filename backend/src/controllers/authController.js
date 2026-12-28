import crypto from 'node:crypto';
import { User, ARTIST_TYPES } from '../models/User.js';
import { Performer } from '../models/Performer.js';
import { ok, fail } from '../utils/response.js';
import { signToken } from '../services/tokenService.js';
import { sendMail, buildBrandedEmail } from '../services/mailService.js';

const RESET_MINUTES = 30;
const SELF_REGISTER_ROLES = ['member', 'artist', 'hotel_admin'];

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function register(req, res) {
  try {
    const { name, email, password, phone, role, artistType } = req.body;
    if (!name || !email || !password) return fail(res, 'name, email and password are required', 400);
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return fail(res, 'Email already registered', 409);

    const selectedRole = SELF_REGISTER_ROLES.includes(role) ? role : 'member';
    if (selectedRole === 'artist' && artistType && !ARTIST_TYPES.includes(artistType)) {
      return fail(res, 'Invalid artist type', 400);
    }

    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: selectedRole,
      artistType: selectedRole === 'artist' ? (artistType || 'Other') : null
    });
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

export async function updateMe(req, res) {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return fail(res, 'User not found', 404);

    const name = req.body?.name;
    const phone = req.body?.phone;
    const artistType = req.body?.artistType;
    const currentPassword = req.body?.currentPassword;
    const newPassword = req.body?.newPassword;

    if (name !== undefined) {
      const n = String(name).trim();
      if (!n) return fail(res, 'Name is required', 400);
      user.name = n;
    }
    if (phone !== undefined) user.phone = String(phone || '').trim();
    if (user.role === 'artist' && artistType !== undefined) {
      if (!ARTIST_TYPES.includes(artistType)) return fail(res, 'Invalid artist type', 400);
      user.artistType = artistType;
    }

    if (newPassword) {
      if (String(newPassword).length < 6) return fail(res, 'Password must be at least 6 characters', 400);
      if (!currentPassword) return fail(res, 'Current password is required to change password', 400);
      const matched = await user.comparePassword(String(currentPassword));
      if (!matched) return fail(res, 'Current password is incorrect', 400);
      user.password = String(newPassword);
    }

    await user.save();

    // Keep linked performer profile in sync for artist accounts
    if (user.role === 'artist') {
      const categoryByType = { Singer: 'singer', Band: 'band', Dancer: 'dancer', DJ: 'dj', Musician: 'instrumentalist', Other: 'other' };
      const perf = await Performer.findOne({ userId: user._id });
      if (perf) {
        if (name !== undefined) perf.name = user.name;
        if (phone !== undefined) perf.contactPhone = user.phone || '';
        if (artistType !== undefined) perf.category = categoryByType[user.artistType] || perf.category;
        await perf.save();
      }
    }

    return ok(res, user.toJSON(), 'Profile updated');
  } catch (err) {
    return fail(res, err.message, 500);
  }
}

export async function forgotPassword(req, res) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return fail(res, 'email is required', 400);

    const generic = 'If that email is registered, a password reset link has been sent.';
    const user = await User.findOne({ email, isActive: true }).select('+resetPasswordTokenHash +resetPasswordExpires');
    if (!user) return ok(res, null, generic);

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = hashResetToken(rawToken);
    user.resetPasswordExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const resetUrl = `${base}/reset-password?token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(email)}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your EventFlow password',
      text: `We received a request to reset your EventFlow password.\n\nReset link (valid for ${RESET_MINUTES} minutes):\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
      html: buildBrandedEmail({
        title: 'Reset your password',
        intro: 'We received a request to reset your EventFlow password. Use the button below to choose a new password — the link is valid for 30 minutes.',
        details: [{ label: 'Account email', value: user.email }],
        ctaLabel: 'Reset your password',
        ctaUrl: resetUrl,
        footerNote: 'If you did not request this, you can ignore this email — your password will not change.'
      })
    });

    return ok(res, null, generic);
  } catch (err) {
    return fail(res, err.message, 500);
  }
}

export async function resetPassword(req, res) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const token = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');
    if (!email || !token || !password) return fail(res, 'email, token and password are required', 400);
    if (password.length < 6) return fail(res, 'Password must be at least 6 characters', 400);

    const tokenHash = hashResetToken(token);
    const user = await User.findOne({
      email,
      isActive: true,
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() }
    }).select('+password +resetPasswordTokenHash +resetPasswordExpires');

    if (!user) return fail(res, 'Reset link is invalid or has expired', 400);

    user.password = password;
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;
    await user.save();

    return ok(res, null, 'Password reset successful. You can now log in.');
  } catch (err) {
    return fail(res, err.message, 500);
  }
}
