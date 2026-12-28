import { Dialog } from '@mikairo/ui';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

/** A section of Settings made of separate actions, such as Security: one modal, no form. */
export function SectionPanel({
  children,
  description,
  onClose,
  title,
}: {
  children: ReactNode;
  description?: string;
  onClose: () => void;
  title: string;
}) {
  const { t } = useTranslation('settings');
  return createPortal(
    <Dialog
      open
      size="lg"
      title={title}
      description={description}
      closeLabel={t('edit.close')}
      onClose={onClose}
    >
      {children}
    </Dialog>,
    document.body,
  );
}
