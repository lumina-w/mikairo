import { FormField } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@/features/account/use-me';
import { NAME_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { SettingSheet } from '@/features/settings/settings-sheet';
import { useSaveMe } from '@/features/settings/use-save-me';

interface SheetProps {
  onClose: () => void;
  open: boolean;
  user: User;
}

/** The name the app greets the person with. */
export function NameSheet({ user, open, onClose }: SheetProps) {
  const { t } = useTranslation(['settings', 'onboarding']);
  const copy = useFieldCopy();
  const me = useSaveMe(user);
  const [name, setName] = useState(user.display_name);
  const trimmed = name.trim();
  const close = () => {
    me.reset();
    setName(user.display_name);
    onClose();
  };
  return (
    <SettingSheet
      open={open}
      title={t('onboarding:profile.name')}
      description={t('onboarding:profile.nameHelper')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={
        trimmed.length === 0
          ? t('onboarding:profile.nameRequired')
          : trimmed === user.display_name
            ? t('edit.unchanged')
            : undefined
      }
      onClose={close}
      onSave={() => me.save({ display_name: trimmed }, close)}
    >
      <FormField
        label={t('onboarding:profile.name')}
        placeholder={t('onboarding:profile.namePlaceholder')}
        helper={t('onboarding:profile.nameHelper')}
        autoComplete="name"
        required
        maxLength={NAME_MAX_LENGTH}
        counterLabel={copy.counterLabel}
        errorMessages={{ valueMissing: t('onboarding:profile.nameRequired') }}
        error={me.error?.message}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </SettingSheet>
  );
}
