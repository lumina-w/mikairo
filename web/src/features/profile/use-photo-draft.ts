import { useEffect, useState } from 'react';
import { pickImage } from '@/features/profile/pick-image';
import { squarePhoto } from '@/features/profile/square-photo';

interface PhotoDraft {
  /** `undefined` keeps the saved photo, `null` removes it. */
  blob: Blob | null | undefined;
  /** What the form shows for a chosen photo. */
  url?: string;
}

/** The photo of the profile form: chosen, cropped on the device and shown, but not saved yet. */
export function usePhotoDraft() {
  const [draft, setDraft] = useState<PhotoDraft>({ blob: undefined });
  const [reading, setReading] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const { url } = draft;
  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const set = (next: PhotoDraft) => {
    setUnreadable(false);
    setDraft(next);
  };
  return {
    ...draft,
    reading,
    unreadable,
    reset: () => set({ blob: undefined }),
    /** Takes the photo out; `saved` says whether the account has one to remove. */
    remove: (saved: boolean) => set({ blob: saved ? null : undefined }),
    choose: () =>
      pickImage((file) => {
        setReading(true);
        squarePhoto(file)
          .then((blob) => set({ blob, url: URL.createObjectURL(blob) }))
          .catch(() => setUnreadable(true))
          .finally(() => setReading(false));
      }),
  };
}
