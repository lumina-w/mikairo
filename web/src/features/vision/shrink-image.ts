/** The longest side and the quality that keep a photo sharp on the board and under 900 KB. */
const MAX_SIDE = 1280;
const QUALITY = 0.82;

/** The size of an image once its longest side is at most `MAX_SIDE`; it never grows. */
export function shrunkSize(width: number, height: number) {
  const ratio = Math.min(1, MAX_SIDE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Shrinks a photo on the device, so one of several megabytes fits the limit of the API. The canvas
 * also drops the metadata, such as where it was taken. Fails when the file is not a readable image.
 */
export async function shrinkImage(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file);
  const { width, height } = shrunkSize(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no canvas');
  // JPEG has no transparency: without this, a transparent image would get a black background.
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', QUALITY),
  );
  if (!blob) throw new Error('the image cannot be saved');
  return blob;
}
