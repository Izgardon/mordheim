/**
 * A picture made small enough to keep (William, 30 Nov 2026): the app stores the map's picture in
 * its database, so the page shrinks it first, to at most 2048 px a side and about 1.5 MB, as WebP
 * where the browser can write it (Safari can't, so JPEG there). The server refuses over 2 MB.
 */

export const MAX_SIDE = 2048;
export const MAX_BYTES = 1.5 * 1024 * 1024;
const QUALITIES = [0.85, 0.75, 0.65, 0.5];
const TYPES = ["image/webp", "image/jpeg"] as const;

/** The size to draw it at: its own, or shrunk to fit `max` on its longer side. */
export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const ratio = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export type ResizedImage = { blob: Blob; width: number; height: number };

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/** The first encoding at or under the limit: WebP (else JPEG) at falling quality. */
async function smallest(canvas: HTMLCanvasElement) {
  for (const type of TYPES) {
    for (const quality of QUALITIES) {
      const blob = await encode(canvas, type, quality);
      // a browser that can't write this type answers PNG: try the next type
      if (!blob || blob.type !== type) break;
      if (blob.size <= MAX_BYTES) return blob;
    }
  }
  return null;
}

/**
 * The picture shrunk and compressed, with its size in pixels; a picture still too big at the
 * lowest quality is drawn smaller again. Throws when the file isn't a picture the browser reads.
 */
export async function resizeImage(file: Blob): Promise<ResizedImage> {
  const bitmap = await createImageBitmap(file);
  let size = fitWithin(bitmap.width, bitmap.height);
  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, size.width, size.height);
      const blob = await smallest(canvas);
      if (blob) return { blob, ...size };
      size = fitWithin(
        size.width,
        size.height,
        Math.round(Math.max(size.width, size.height) * 0.75)
      );
    }
  } finally {
    bitmap.close();
  }
  throw new Error("That picture is too large to keep, even made smaller.");
}
