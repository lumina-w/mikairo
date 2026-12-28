import { useEffect, useRef, useState } from 'react';
import { pickImage } from '@/features/profile/pick-image';
import { shrinkImage } from '@/features/vision/shrink-image';

/** Opens the picker of the device and shrinks what the person chooses. */
export function useImagePicker(onPick: (image: Blob) => void) {
  const [reading, setReading] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  return {
    reading,
    unreadable,
    pick: () =>
      pickImage((file) => {
        setUnreadable(false);
        setReading(true);
        shrinkImage(file)
          .then(onPick, () => setUnreadable(true))
          .finally(() => setReading(false));
      }),
  };
}

/** An image chosen in a form and not saved yet, with the address that shows it. */
export interface ImageDraft {
  blob: Blob;
  url: string;
}

/** The images a form holds until it is saved. */
export function useImageDrafts() {
  const [drafts, setDrafts] = useState<readonly ImageDraft[]>([]);
  const created = useRef<string[]>([]);
  useEffect(() => {
    const urls = created.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const picker = useImagePicker((blob) => {
    const url = URL.createObjectURL(blob);
    created.current.push(url);
    setDrafts((value) => [...value, { blob, url }]);
  });
  return {
    ...picker,
    drafts,
    remove: (url: string) => setDrafts((value) => value.filter((draft) => draft.url !== url)),
  };
}
