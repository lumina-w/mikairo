import { BottomSheet, Button, Stack, Text } from '@mikairo/ui';
import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RoutineItems } from '@/features/routines/routine-items';

/**
 * The items of a list on a day (flow 23, step 5). Ticking them never logs the habit, so the sheet
 * says it. A day that cannot be ticked is read only, with its reason.
 */
export function RoutineListSheet({
  name,
  habit,
  items,
  readOnlyReason,
  onTick,
  onEdit,
  onClose,
}: {
  name: string;
  habit: string;
  items: readonly { id: string; text: string; done: boolean }[];
  readOnlyReason: string | undefined;
  onTick: (item: string, done: boolean) => void;
  /** Opens the form of the list, while a change applies to the week on screen. */
  onEdit?: (() => void) | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation('routines');
  const done = items.filter((item) => item.done).length;
  return (
    <BottomSheet
      open
      title={name}
      description={t('sheet.description', { habit, done, total: items.length })}
      closeLabel={t('close')}
      onClose={onClose}
      {...(onEdit
        ? {
            footer: (
              <Button type="button" variant="secondary" icon={Pencil} onClick={onEdit}>
                {t('edit')}
              </Button>
            ),
          }
        : {})}
    >
      <Stack gap={3}>
        <RoutineItems
          name={name}
          items={items}
          readOnlyReason={readOnlyReason}
          onTick={onTick}
        />
        <Text variant="bodySm" tone="muted">
          {readOnlyReason ?? t('sheet.apart')}
        </Text>
      </Stack>
    </BottomSheet>
  );
}
