/**
 * Disabled in NovaBook 3D Keynote Promo Studio (Local Mock Mode Only).
 * Returns a local mock response without touching Firebase Admin or FCM.
 */
export default function handler(_req, res) {
  return res.status(200).json({
    ok: true,
    mock: true,
    message: "Push notifications are disabled in Promo Studio local mock mode.",
  });
}
