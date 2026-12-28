/** The types the API takes; phones convert their own formats to one of them. */
export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

/**
 * Opens the file picker of the device. The input is in the page while the picker is open: Safari
 * drops the `change` of one that is not.
 */
export function pickImage(onPick: (file: File) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = PHOTO_TYPES;
  input.hidden = true;
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.remove();
    if (file) onPick(file);
  });
  input.addEventListener('cancel', () => input.remove());
  document.body.append(input);
  input.click();
}
