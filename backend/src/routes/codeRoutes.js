import express from 'express';
import { executeCodeProxy } from '../controllers/codeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

const codeRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many code execution requests. Please wait a moment and try again.',
});

router.post('/execute', protect, codeRateLimiter, executeCodeProxy);

export default router;
