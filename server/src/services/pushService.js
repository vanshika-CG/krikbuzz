import { setVapidDetails, sendNotification } from "web-push";
import PushSubscription from "../models/PushSubscription.js";

let configured = false;

const initVapid = () => {
  if (configured) return true;

  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject =
    process.env.VAPID_SUBJECT || "mailto:admin@krikbuzz-live.local";

  if (!publicKey || !privateKey) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
};

export const isPushConfigured = () => initVapid();

export const getVapidPublicKey = () =>
  initVapid() ? process.env.VAPID_PUBLIC_KEY : null;

export const sendWicketPushNotifications = async (matchId, payload) => {
  if (!initVapid()) return { sent: 0, removed: 0, skipped: true };

  const subscriptions = await PushSubscription.find({ matchId }).lean();
  if (subscriptions.length === 0) {
    return { sent: 0, removed: 0, skipped: false };
  }

  const serialized = JSON.stringify(payload);
  let sent = 0;
  const staleEndpoints = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          serialized,
          { TTL: 60 }
        );
        sent += 1;
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          staleEndpoints.push(sub.endpoint);
        } else {
          console.error("Web push send error:", err?.message || err);
        }
      }
    })
  );

  if (staleEndpoints.length > 0) {
    await PushSubscription.deleteMany({
      endpoint: { $in: staleEndpoints },
    });
  }

  return { sent, removed: staleEndpoints.length, skipped: false };
};
