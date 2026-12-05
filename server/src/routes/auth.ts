import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { User } from '../models/User';
import { AppError, asyncHandler, logActivity } from '../utils/helpers';
import { clearAuthCookie, requireAuth, setAuthCookie, signToken } from '../middleware/auth';
import { authLimiter } from '../middleware/limits';

const router = Router();

const password = z.string().min(8, 'At least 8 characters').max(100).regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
const registerSchema = z.object({
  email: z.string().email().max(160),
  password,
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30).optional().default(''),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const profileSchema = z.object({ firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80), phone: z.string().trim().max(30).default('') });
export const addressSchemaZ = z.object({
  label: z.string().trim().max(40).optional().default(''),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(1).max(80),
  postalCode: z.string().trim().min(1).max(20),
  country: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30).optional().default(''),
  isDefault: z.boolean().optional().default(false),
});

const userOut = (u: any) => {
  const o = u.toJSON();
  return { id: o.id, email: o.email, firstName: o.firstName, lastName: o.lastName, phone: o.phone, role: o.role, addresses: o.addresses ?? [] };
};

router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const b = registerSchema.parse(req.body);
  if (await User.exists({ email: b.email.toLowerCase() })) throw new AppError(409, 'An account with this email already exists');
  const user = await User.create({ ...b, passwordHash: await bcrypt.hash(b.password, 12), role: 'customer' });
  setAuthCookie(res, signToken(String(user._id), user.role));
  res.status(201).json({ user: userOut(user) });
}));

router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const b = loginSchema.parse(req.body);
  const user = await User.findOne({ email: b.email.toLowerCase() }).select('+passwordHash');
  const ok = user ? await bcrypt.compare(b.password, user.passwordHash) : await bcrypt.compare(b.password, '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali');
  if (!user || !ok) throw new AppError(401, 'Incorrect email or password');
  if (!user.isActive) throw new AppError(403, 'This account has been deactivated');
  user.lastLoginAt = new Date();
  await user.save();
  setAuthCookie(res, signToken(String(user._id), user.role));
  if (user.role === 'admin') await logActivity(`Administrator ${user.email} signed in`, user.email);
  res.json({ user: userOut(user) });
}));

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError(401, 'Authentication required');
  res.json({ user: userOut(user) });
}));

router.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const b = profileSchema.parse(req.body);
  const user = await User.findByIdAndUpdate(req.user!.id, b, { new: true });
  res.json({ user: userOut(user) });
}));

router.patch('/password', requireAuth, authLimiter, asyncHandler(async (req, res) => {
  const b = z.object({ currentPassword: z.string().min(1), newPassword: password }).parse(req.body);
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user || !(await bcrypt.compare(b.currentPassword, user.passwordHash))) throw new AppError(400, 'Current password is incorrect');
  user.passwordHash = await bcrypt.hash(b.newPassword, 12);
  await user.save();
  res.json({ ok: true });
}));

const withDefault = (user: any, targetId: string | null, isDefault: boolean) => {
  if (isDefault) user.addresses.forEach((a: any) => { if (String(a._id) !== targetId) a.isDefault = false; });
};

router.post('/addresses', requireAuth, asyncHandler(async (req, res) => {
  const b = addressSchemaZ.parse(req.body);
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError(401, 'Authentication required');
  if (user.addresses.length >= 10) throw new AppError(400, 'You can save up to 10 addresses');
  const isDefault = b.isDefault || user.addresses.length === 0;
  withDefault(user, null, isDefault);
  user.addresses.push({ ...b, isDefault } as any);
  await user.save();
  res.status(201).json({ user: userOut(user) });
}));

router.put('/addresses/:id', requireAuth, asyncHandler(async (req, res) => {
  const b = addressSchemaZ.parse(req.body);
  const user = await User.findById(req.user!.id);
  const addr = user?.addresses.id(req.params.id);
  if (!user || !addr) throw new AppError(404, 'Address not found');
  addr.set(b);
  withDefault(user, req.params.id, b.isDefault);
  await user.save();
  res.json({ user: userOut(user) });
}));

router.delete('/addresses/:id', requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user!.id);
  const addr = user?.addresses.id(req.params.id);
  if (!user || !addr) throw new AppError(404, 'Address not found');
  addr.deleteOne();
  if (user.addresses.length && !user.addresses.some((a) => a.isDefault)) user.addresses[0].isDefault = true;
  await user.save();
  res.json({ user: userOut(user) });
}));

export default router;
