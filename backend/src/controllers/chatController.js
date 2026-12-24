import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import { listChat, addChatMessage, findChatMessage, deleteChatMessage } from '../db/chat.js';
import { emitChatChanged } from '../utils/realtime.js';
import chatbot from '../utils/chatbot.js';

const MAX_LENGTH = 500;

// @desc    Recent community chat messages
// @route   GET /api/chat
// @access  Public
export const getChat = asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await listChat() });
});

// @desc    Post a chat message (the sender always comes from the login token)
// @route   POST /api/chat
// @access  Private
export const postChat = asyncHandler(async (req, res) => {
    const text = String(req.body.text || '').trim();
    if (!text) throw new ApiError(400, 'Message cannot be empty');
    if (text.length > MAX_LENGTH) throw new ApiError(400, `Message cannot exceed ${MAX_LENGTH} characters`);

    const data = [await addChatMessage({ user: req.user, text })];
    if (chatbot.shouldRespond(text, req.user.role)) {
        data.push(await addChatMessage({ user: chatbot.sender, text: chatbot.generateResponse(text) }));
    }
    await emitChatChanged(req);
    res.status(201).json({ success: true, data });
});

// @desc    Delete a chat message
// @route   DELETE /api/chat/:id
// @access  Private (own message or Admin)
export const removeChat = asyncHandler(async (req, res) => {
    const message = await findChatMessage(req.params.id);
    if (!message) throw new ApiError(404, 'Message not found');
    if (message.sender._id !== req.user._id && req.user.role !== 'admin') {
        throw new ApiError(403, 'Not authorized to delete this message');
    }
    await deleteChatMessage(message.id);
    await emitChatChanged(req);
    res.status(200).json({ success: true, data: { id: message.id } });
});
