import Match from "../models/Match.js";
import ChatMessage from "../models/ChatMessage.js";
import { moderateMessage } from "../services/moderationService.js";
import { broadcastChat } from "../sockets/socketHandler.js";

export const sendChatMessage = async (req, res) => {
  try {
    const { text } = req.body;
    const { id: matchId } = req.params;

    if (typeof text !== "string" || !text.trim() || text.length > 500) {
      return res.status(400).json({
        message: "Message must contain 1 to 500 characters"
      });
    }

    const match = await Match.findOne({ matchId });

    if (!match) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    let moderation;

    try {
      moderation = await moderateMessage(text.trim());
    } catch (error) {
      console.error("Moderation error:", error.message);

      return res.status(503).json({
        message: "Chat moderation is temporarily unavailable"
      });
    }

    if (!moderation.allowed) {
      return res.status(422).json({
        message: "Message rejected by moderation",
        reason: moderation.reason
      });
    }

    const savedMessage = await ChatMessage.create({
      matchId,
      userId: req.user._id,
      username: req.user.name,
      text: text.trim()
    });

    const messageData = savedMessage.toObject();

    broadcastChat(matchId, messageData);

    return res.status(201).json({
      message: "Message sent successfully",
      chat: messageData
    });
  } catch (error) {
    console.error("Chat error:", error);

    return res.status(500).json({
      message: "Unable to send chat message"
    });
  }
};

export const getChatMessages = async (req, res) => {
  try {
    const { id: matchId } = req.params;

    const messages = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.json({
      messages: messages.reverse()
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to fetch chat messages"
    });
  }
};