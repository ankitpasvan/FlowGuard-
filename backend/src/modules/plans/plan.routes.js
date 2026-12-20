import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { list } from './plan.controller.js';

const router = Router();

router.get('/', authenticate, list);

export default router;
