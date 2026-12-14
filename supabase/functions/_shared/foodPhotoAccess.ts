const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET_MARKER = "/food-photos/";

/**
 * Returns a food-photo storage path only when it belongs to the expected user.
 * Accepts the bare path used during upload and legacy public/signed URLs.
 */
export function ownedFoodPhotoPath(value: unknown, userId: string): string | null {
  if (typeof value !== "string" || !UUID_REGEX.test(userId)) return null;

  const withoutQuery = value.split("?", 1)[0];
  const markerIndex = withoutQuery.indexOf(BUCKET_MARKER);
  const rawPath = markerIndex >= 0
    ? withoutQuery.slice(markerIndex + BUCKET_MARKER.length)
    : withoutQuery;

  if (!rawPath || rawPath.length > 500) return null;

  try {
    const path = decodeURIComponent(rawPath);
    if (!path || path.includes("\0") || path.includes("\\")) return null;

    const segments = path.split("/");
    if (segments.length < 2 || segments[0] !== userId) return null;
    if (segments.some((segment) => !segment || segment === "." || segment === "..")) return null;

    return path;
  } catch {
    return null;
  }
}
