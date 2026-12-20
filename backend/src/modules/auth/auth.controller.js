import { asyncHandler } from '../../common/utils/asyncHandler.js';
import { getCurrentUser, loginUser, registerUser } from './auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser(req.body);
  res.status(201).json({ success: true, data: { user, token } });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body);
  res.status(200).json({ success: true, data: { user, token } });
});

export const me = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  res.status(200).json({ success: true, data: { user } });
});
