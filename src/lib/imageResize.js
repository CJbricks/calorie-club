/**
 * imageResize.js
 * Browser-side photo prep for From-photo import: resize to ~1600px on
 * the long side as JPEG (~0.8 quality) so the request stays under
 * Vercel's ~4.5MB body limit.
 */

export const PHOTO_LONG_SIDE = 1600;
export const PHOTO_JPEG_QUALITY = 0.8;
export const PHOTO_IMPORT_MAX_IMAGES = 4;

/**
 * Resize a File/Blob to a JPEG data URL (or original data URL if tiny).
 * Returns { dataUrl, mediaType, width, height, bytesApprox }.
 */
export async function resizeImageForPhotoImport(
  file,
  { maxLongSide = PHOTO_LONG_SIDE, quality = PHOTO_JPEG_QUALITY } = {},
) {
  if (!file) throw new Error("Choose a photo first.");
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    throw new Error("This browser can’t resize photos. Try Paste text instead.");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const longSide = Math.max(bitmap.width, bitmap.height);
    const scale = longSide > maxLongSide ? maxLongSide / longSide : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn’t prepare that photo.");
    ctx.drawImage(bitmap, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const comma = dataUrl.indexOf(",");
    const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : "";
    return {
      dataUrl,
      mediaType: "image/jpeg",
      width,
      height,
      bytesApprox: Math.ceil((b64.length * 3) / 4),
    };
  } finally {
    bitmap.close?.();
  }
}

/** Parse a data URL into { mediaType, base64 }. */
export function splitDataUrl(dataUrl) {
  const raw = String(dataUrl || "");
  const match = raw.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) return null;
  return { mediaType: match[1], base64: match[2] };
}
