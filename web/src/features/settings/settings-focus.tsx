import { FieldLabel } from '@/shared/ui/atoms/field-label';
import { Inline } from '@/shared/ui/atoms/inline';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  useDeletePreset,
  useFocusPresets,
  useSavePreset,
  type FocusPreset,
} from '@/features/sessions/use-presets';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { Stepper } from '@/shared/ui/molecules/stepper';
import { TextField } from '@/shared/ui/molecules/text-field';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { toast } from '@/shared/ui/organisms/toast-store';

function summary(preset: FocusPreset, t: TFunction<['settings', 'categories']>) {
  const base = `${preset.work_minutes}/${preset.break_minutes} · `;
  return (
    base +
    (preset.long_break_minutes
      ? t('focus.summary', { cycles: preset.cycles, long: preset.long_break_minutes })
      : t('focus.summaryNoLong', { cycles: preset.cycles }))
  );
}

function PresetForm({ preset, onDone }: { preset: FocusPreset | null; onDone: () => void }) {
  const { t } = useTranslation('settings');
  const save = useSavePreset();
  const remove = useDeletePreset();
  const [name, setName] = useState(preset?.name ?? '');
  const [work, setWork] = useState(preset?.work_minutes ?? 25);
  const [rest, setRest] = useState(preset?.break_minutes ?? 5);
  const [cycles, setCycles] = useState(preset?.cycles ?? 4);
  const [longBreak, setLongBreak] = useState(preset?.long_break_minutes ?? 0);
  const [error, setError] = useState<string | undefined>();
  const stepper = (
    label: string,
    value: number,
    set: (v: number) => void,
    min: number,
    max: number,
    step = 1,
  ) => (
    <Inline variant="between">
      <FieldLabel>{label}</FieldLabel>
      <Stepper
        value={value}
        step={step}
        min={min}
        max={max}
        unitLabel={label === t('focus.cycles') ? undefined : t('focus.minutes')}
        decreaseLabel={`${label} −`}
        increaseLabel={`${label} +`}
        onChange={set}
        size={44}
      />
    </Inline>
  );
  return (
    <StackedForm
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) {
          setError(t('categories:errors.nameRequired'));
          return;
        }
        void save
          .mutateAsync({
            id: preset?.id,
            body: {
              name: name.trim(),
              work_minutes: work,
              break_minutes: rest,
              cycles,
              long_break_minutes: longBreak || null,
            },
          })
          .then(onDone)
          .catch((problem: unknown) => setError(isApiError(problem) ? problem.title : undefined));
      }}
    >
      <TextField
        label={t('focus.name')}
        value={name}
        maxLength={40}
        error={error}
        onChange={(event) => setName(event.target.value)}
      />
      {stepper(t('focus.focusLen'), work, setWork, 1, 180, 5)}
      {stepper(t('focus.breakLen'), rest, setRest, 0, 60)}
      {stepper(t('focus.cycles'), cycles, setCycles, 1, 12)}
      {stepper(t('focus.longBreak'), longBreak, setLongBreak, 0, 60, 5)}
      <SupportingText size="xs">{t('focus.longBreakHelp')}</SupportingText>
      <Inline variant="equal">
        {preset ? (
          <Button
            variant="dangerGhost"
            loading={remove.isPending}
            onClick={() =>
              void remove.mutateAsync(preset.id).then(() => {
                toast.success(t('focus.deleted'));
                onDone();
              })
            }
          >
            {t('focus.delete')}
          </Button>
        ) : null}
        <Button type="submit" loading={save.isPending}>
          {t('focus.save')}
        </Button>
      </Inline>
    </StackedForm>
  );
}

/** Focus setups (15e): read-only defaults and the user's own, edited in a sheet. */
export function SettingsFocus() {
  const { t } = useTranslation(['settings', 'categories']);
  const online = useOnline();
  const presets = useFocusPresets();
  const [editing, setEditing] = useState<FocusPreset | null | 'new'>(null);
  const defaults = (presets.data ?? []).filter((p) => p.is_default);
  const custom = (presets.data ?? []).filter((p) => !p.is_default);
  return (
    <Stack gap="6">
      {!online ? <Banner variant="offline">{t('common:onlineOnly')}</Banner> : null}
      <ListSection title={t('focus.defaults')}>
        {defaults.map((preset) => (
          <ListRow key={preset.id} title={preset.name} subtitle={summary(preset, t)} />
        ))}
      </ListSection>
      <ListSection title={t('focus.custom')}>
        {custom.map((preset) => (
          <ListRow
            key={preset.id}
            title={preset.name}
            subtitle={summary(preset, t)}
            disabled={!online}
            onClick={() => setEditing(preset)}
          />
        ))}
      </ListSection>
      <Button
        variant="outline"
        icon={<Plus size={18} strokeWidth={1.75} aria-hidden="true" />}
        disabled={!online}
        onClick={() => setEditing('new')}
      >
        {t('focus.new')}
      </Button>
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing && editing !== 'new' ? t('focus.edit', { name: editing.name }) : t('focus.new')
        }
      >
        {editing !== null ? (
          <PresetForm
            key={editing === 'new' ? 'new' : editing.id}
            preset={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Dialog>
    </Stack>
  );
}
