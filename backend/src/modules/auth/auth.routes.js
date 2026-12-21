import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { authRateLimit } from '../../common/middleware/authRateLimit.js';
import { validate } from '../../common/middleware/validate.js';
import { login, me, register } from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.validation.js';

const router = Router();

router.post('/register', authRateLimit(), validate(registerSchema), register);
router.post('/login', authRateLimit(), validate(loginSchema), login);
router.get('/me', authenticate, me);

export default router;
