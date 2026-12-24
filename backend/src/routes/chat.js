import express from 'express';
import { getChat, postChat, removeChat } from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';
import { limits } from '../middleware/rateLimit.js';

const router = express.Router();

router.get('/', getChat);
router.post('/', protect, limits.chat, postChat);
router.delete('/:id', protect, removeChat);

export default router;
