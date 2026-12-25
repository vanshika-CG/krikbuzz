import express from "express";
import { z } from "zod";
import PushSubscription from "../models/PushSubscription.js";
import {
  getVapidPublicKey,
  isPushConfigured,
} from "../services/pushService.js";
import { validateBody } from "../middleware/validate.js";

const router = express.Router();

const subscribeSchema = z.object({
  matchId: z.string().trim().min(1).max(60),
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(256),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048),
});

router.get("/public-key", (req, res) => {
  return res.json({
    enabled: isPushConfigured(),
    publicKey: getVapidPublicKey(),
  });
});

router.post("/subscribe", validateBody(subscribeSchema), async (req, res) => {
  try {
    if (!isPushConfigured()) {
      return res.status(503).json({
        message: "Web Push is not configured on this server (missing VAPID keys).",
      });
    }

    const { matchId, endpoint, keys } = req.body;

    await PushSubscription.updateOne(
      { endpoint },
      {
        $set: {
          matchId,
          keys,
        },
      },
      { upsert: true }
    );

    return res.status(201).json({
      message: "Subscribed to wicket push notifications.",
      matchId,
    });
  } catch (error) {
    console.error("Push subscribe error:", error.message);
    return res.status(500).json({
      message: "Unable to save push subscription.",
    });
  }
});

router.delete(
  "/unsubscribe",
  validateBody(unsubscribeSchema),
  async (req, res) => {
    try {
      await PushSubscription.deleteOne({ endpoint: req.body.endpoint });
      return res.json({
        message: "Unsubscribed from wicket push notifications.",
      });
    } catch (error) {
      console.error("Push unsubscribe error:", error.message);
      return res.status(500).json({
        message: "Unable to remove push subscription.",
      });
    }
  }
);

export default router;
