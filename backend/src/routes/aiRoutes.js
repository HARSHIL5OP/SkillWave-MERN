import express from 'express';
import { summarize, generateRoadmap, chat } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

const aiRateLimiter = createRateLimiter({
  windowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_MAX) || 20,
  message: 'AI rate limit exceeded. Please wait before sending more requests.',
});

router.post('/summarize', protect, aiRateLimiter, summarize);
router.post('/roadmap', protect, aiRateLimiter, generateRoadmap);
router.post('/chat', protect, aiRateLimiter, chat);

export default router;
