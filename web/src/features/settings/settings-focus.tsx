import {
  Banner,
  Button,
  type ButtonLoadingProps,
  Dialog,
  FormField,
  Label,
  ListRow,
  ListSection,
  Stack,
  Stepper,
  Text,
  toast,
} from '@mikairo/ui';
import { Plus, Save } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  useDeletePreset,
  useFocusPresets,
  useSavePreset,
  type FocusPreset,
} from '@/features/sessions/use-presets';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';

function summary(preset: FocusPreset, t: TFunction<['settings', 'categories']>) {
  const base = `${preset.work_minutes}/${preset.break_minutes} · `;
  return (
    base +
    (preset.long_break_minutes
      ? t('focus.summary', { cycles: preset.cycles, long: preset.long_break_minutes })
      : t('focus.summaryNoLong', { cycles: preset.cycles }))
  );
}

/** One length of the setup: its label on the left and a Stepper the label names. */
function LengthField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}) {
  const { t, i18n } = useTranslation('settings');
  const id = useId();
  return (
    <Stack direction="horizontal" justify="between" align="center" gap={3}>
      <Label htmlFor={id}>{label}</Label>
      <Stepper
        id={id}
        value={value}
        onValueChange={onChange}
        step={step}
        min={min}
        max={max}
        locale={i18n.language}
        {...(unit ? { unit } : {})}
        labels={{
          decrease: t('focus.decrease', { label }),
          increase: t('focus.increase', { label }),
          minimumReached: t('focus.minimumReached', { label, min }),
          maximumReached: t('focus.maximumReached', { label, max }),
        }}
      />
    </Stack>
  );
}

function PresetForm({ preset, onDone }: { preset: FocusPreset | null; onDone: () => void }) {
  const { t } = useTranslation(['settings', 'categories']);
  const save = useSavePreset();
  const remove = useDeletePreset();
  const [name, setName] = useState(preset?.name ?? '');
  const [work, setWork] = useState(preset?.work_minutes ?? 25);
  const [rest, setRest] = useState(preset?.break_minutes ?? 5);
  const [cycles, setCycles] = useState(preset?.cycles ?? 4);
  const [longBreak, setLongBreak] = useState(preset?.long_break_minutes ?? 0);
  const [error, setError] = useState<string | undefined>();
  const minutes = t('focus.minutes');
  const saving: ButtonLoadingProps = save.isPending
    ? { loading: true, loadingReason: t('focus.saving') }
    : {};
  const deleting: ButtonLoadingProps = remove.isPending
    ? { loading: true, loadingReason: t('focus.deleting') }
    : {};
  return (
    <Stack
      as="form"
      gap={4}
      noValidate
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
          .catch((problem: unknown) => setError(describeError(problem)));
      }}
    >
      <FormField
        label={t('focus.name')}
        value={name}
        maxLength={40}
        counterLabel={(length, max) => t('focus.counter', { length, max })}
        placeholder={t('focus.namePlaceholder')}
        errorMessages={{}}
        {...(error ? { error } : {})}
        onChange={(event) => setName(event.target.value)}
      />
      <LengthField
        label={t('focus.focusLen')}
        value={work}
        onChange={setWork}
        min={1}
        max={180}
        step={5}
        unit={minutes}
      />
      <LengthField
        label={t('focus.breakLen')}
        value={rest}
        onChange={setRest}
        min={0}
        max={60}
        unit={minutes}
      />
      <LengthField label={t('focus.cycles')} value={cycles} onChange={setCycles} min={1} max={12} />
      <LengthField
        label={t('focus.longBreak')}
        value={longBreak}
        onChange={setLongBreak}
        min={0}
        max={60}
        step={5}
        unit={minutes}
      />
      <Text as="p" variant="caption" tone="muted">
        {t('focus.longBreakHelp')}
      </Text>
      <Stack direction="horizontal" gap={2} justify="end" wrap>
        {preset ? (
          <Button
            type="button"
            variant="dangerGhost"
            {...deleting}
            onClick={() =>
              void remove.mutateAsync(preset.id).then(() => {
                toast(t('focus.deleted'));
                onDone();
              })
            }
          >
            {t('focus.delete')}
          </Button>
        ) : null}
        <Button type="submit" variant="primary" icon={Save} {...saving}>
          {t('focus.save')}
        </Button>
      </Stack>
    </Stack>
  );
}

/** Focus setups (15e): read-only defaults and the user's own, edited in a sheet. */
export function SettingsFocus() {
  const { t } = useTranslation(['settings', 'categories', 'common']);
  const online = useOnline();
  const presets = useFocusPresets();
  const [editing, setEditing] = useState<FocusPreset | null | 'new'>(null);
  const defaults = (presets.data ?? []).filter((p) => p.is_default);
  const custom = (presets.data ?? []).filter((p) => !p.is_default);
  const offline = online
    ? {}
    : ({ disabled: true, disabledReason: t('common:onlineOnly') } as const);
  return (
    <Stack gap={6}>
      {!online ? (
        <Banner tone="warning" title={t('focus.offlineTitle')} action={null}>
          {t('common:onlineOnly')}
        </Banner>
      ) : null}
      <ListSection title={t('focus.defaults')}>
        {defaults.map((preset, index) => (
          <ListRow
            key={preset.id}
            as="li"
            divider={index > 0}
            title={preset.name}
            description={summary(preset, t)}
          />
        ))}
      </ListSection>
      <ListSection title={t('focus.custom')}>
        {custom.map((preset, index) =>
          online ? (
            <ListRow
              key={preset.id}
              as="li"
              divider={index > 0}
              title={preset.name}
              description={summary(preset, t)}
              control="chevron"
              onClick={() => setEditing(preset)}
            />
          ) : (
            <ListRow
              key={preset.id}
              as="li"
              divider={index > 0}
              title={preset.name}
              description={summary(preset, t)}
            />
          ),
        )}
      </ListSection>
      <Stack direction="horizontal">
        <Button
          type="button"
          variant="secondary"
          icon={Plus}
          {...offline}
          onClick={() => setEditing('new')}
        >
          {t('focus.new')}
        </Button>
      </Stack>
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        closeLabel={t('focus.close')}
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
