/** Twice what the API keeps, so its own resize still has detail to work with. */
const MAX_SIDE = 512;

/** The largest centred square of an image, as `drawImage` takes it. */
export function centredSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side };
}

/** The file is not an image this browser can read. */
export class UnreadableImage extends Error {}

/**
 * Crops a photo to its centre and shrinks it on the device, so a phone photo of several megabytes
 * fits the limit of the API. The canvas also drops the metadata, such as where it was taken.
 */
export async function squarePhoto(file: Blob): Promise<Blob> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (cause) {
    throw new UnreadableImage('the image cannot be read', { cause });
  }
  const { x, y, side } = centredSquare(image.width, image.height);
  const size = Math.min(side, MAX_SIDE);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new UnreadableImage('no canvas');
  // JPEG has no transparency: without this, a transparent logo would get a black background.
  context.fillStyle = 'white';
  context.fillRect(0, 0, size, size);
  context.drawImage(image, x, y, side, side, 0, 0, size, size);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.9),
  );
  if (!blob) throw new UnreadableImage('the image cannot be saved');
  return blob;
}
