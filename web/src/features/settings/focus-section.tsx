import {
  Banner,
  Button,
  type ButtonDisabledProps,
  FormField,
  Label,
  ListRow,
  ListSection,
  RadioCardGroup,
  Stack,
  Stepper,
  Text,
  toast,
} from '@mikairo/ui';
import { Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useUpdateMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import {
  useDefaultPreset,
  useDeletePreset,
  useSavePreset,
  type FocusPreset,
} from '@/features/sessions/use-presets';
import { busy } from '@/features/auth/field-copy';
import { SettingsSection } from '@/features/settings/settings-section';
import { SettingsTab } from '@/features/settings/settings-tab';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';

function summary(preset: FocusPreset, t: TFunction<['settings', 'common']>) {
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

const draftOf = (preset: FocusPreset | null) => ({
  name: preset?.name ?? '',
  work: preset?.work_minutes ?? 25,
  rest: preset?.break_minutes ?? 5,
  cycles: preset?.cycles ?? 4,
  longBreak: preset?.long_break_minutes ?? 0,
});

/** A new setup or one of the person's own, in a modal over the list. */
function PresetForm({ preset, onDone }: { preset: FocusPreset | null; onDone: () => void }) {
  const { t } = useTranslation('settings');
  const save = useSavePreset();
  const remove = useDeletePreset();
  const [draft, setDraft] = useState(() => draftOf(preset));
  const [error, setError] = useState<string | undefined>();
  const set = (patch: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...patch }));
  const minutes = t('focus.minutes');
  const title = preset ? t('focus.edit', { name: preset.name }) : t('focus.new');
  const failed = (problem: unknown) => setError(describeError(problem));
  return (
    <SettingsSection
      formOnly
      title={title}
      onClose={onDone}
      form={{
        title,
        dirty: JSON.stringify(draft) !== JSON.stringify(draftOf(preset)),
        saving: save.isPending,
        onReset: () => setError(undefined),
        onSave: (done) => {
          const name = draft.name.trim();
          if (!name) {
            setError(t('focus.nameRequired'));
            return;
          }
          save
            .mutateAsync({
              id: preset?.id,
              body: {
                name,
                work_minutes: draft.work,
                break_minutes: draft.rest,
                cycles: draft.cycles,
                long_break_minutes: draft.longBreak || null,
              },
            })
            .then(done)
            .catch(failed);
        },
        children: (
          <>
            <FormField
              label={t('focus.name')}
              value={draft.name}
              maxLength={40}
              counterLabel={(length, max) => t('focus.counter', { length, max })}
              placeholder={t('focus.namePlaceholder')}
              errorMessages={{}}
              {...(error ? { error } : {})}
              onChange={(event) => {
                setError(undefined);
                set({ name: event.target.value });
              }}
            />
            <LengthField
              label={t('focus.focusLen')}
              value={draft.work}
              onChange={(work) => set({ work })}
              min={1}
              max={180}
              step={5}
              unit={minutes}
            />
            <LengthField
              label={t('focus.breakLen')}
              value={draft.rest}
              onChange={(rest) => set({ rest })}
              min={0}
              max={60}
              unit={minutes}
            />
            <LengthField
              label={t('focus.cycles')}
              value={draft.cycles}
              onChange={(cycles) => set({ cycles })}
              min={1}
              max={12}
            />
            <LengthField
              label={t('focus.longBreak')}
              value={draft.longBreak}
              onChange={(longBreak) => set({ longBreak })}
              min={0}
              max={60}
              step={5}
              unit={minutes}
            />
            <Text as="p" variant="caption" tone="muted">
              {t('focus.longBreakHelp')}
            </Text>
            {preset ? (
              <Stack direction="horizontal">
                <Button
                  type="button"
                  variant="dangerGhost"
                  {...busy(remove.isPending, t('focus.deleting'))}
                  onClick={() =>
                    void remove
                      .mutateAsync(preset.id)
                      .then(() => {
                        toast(t('focus.deleted'));
                        onDone();
                      })
                      .catch(failed)
                  }
                >
                  {t('focus.delete')}
                </Button>
              </Stack>
            ) : null}
          </>
        ),
      }}
    />
  );
}

/** The setup every session starts with (flow 16): any of the built-in ones or the person's own. */
function DefaultPreset() {
  const { t } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const { presets, preset } = useDefaultPreset();
  const update = useUpdateMe();
  const blocked = !online
    ? t('common:onlineOnly')
    : update.isPending
      ? t('focus.defaultSaving')
      : undefined;
  if (presets.length === 0) return null;
  return (
    <Stack gap={3}>
      {update.isError ? (
        <Banner tone="error" title={t('focus.defaultFailed')} action={null}>
          {describeError(update.error)}
        </Banner>
      ) : null}
      <RadioCardGroup
        legend={t('focus.default')}
        hint={t('focus.defaultHelp')}
        columns={2}
        value={preset?.id ?? ''}
        onValueChange={(id) =>
          update.mutate(
            { default_focus_preset: id },
            {
              onSuccess: () =>
                toast(
                  t('focus.defaultSaved', { name: presets.find((item) => item.id === id)?.name }),
                ),
            },
          )
        }
        options={presets.map((item) => ({
          value: item.id,
          label: item.name,
          description: summary(item, t),
        }))}
        {...blockedBy(blocked)}
      />
    </Stack>
  );
}

/** Settings › Focus (15e): the setup sessions start with, then the person's own, to edit. */
export function FocusTab() {
  const { t } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const { presets } = useDefaultPreset();
  const [editing, setEditing] = useState<FocusPreset | 'new' | null>(null);
  const custom = presets.filter((preset) => !preset.is_default);
  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('common:onlineOnly') };
  return (
    <SettingsTab
      title={t('sections.focus')}
      description={t('page.focus')}
      action={
        <Button
          type="button"
          variant="primary"
          icon={Plus}
          {...offline}
          onClick={() => setEditing('new')}
        >
          {t('focus.new')}
        </Button>
      }
    >
      {!online ? (
        <Banner tone="warning" title={t('focus.offlineTitle')} action={null}>
          {t('common:onlineOnly')}
        </Banner>
      ) : null}
      <DefaultPreset />
      <ListSection headingLevel="h3" title={t('focus.custom')}>
        {custom.length === 0 ? <ListRow as="li" title={t('focus.noneYet')} /> : null}
        {custom.map((preset) =>
          online ? (
            <ListRow
              key={preset.id}
              as="li"
              divider
              title={preset.name}
              description={summary(preset, t)}
              control="chevron"
              onClick={() => setEditing(preset)}
            />
          ) : (
            <ListRow
              key={preset.id}
              as="li"
              divider
              title={preset.name}
              description={summary(preset, t)}
            />
          ),
        )}
      </ListSection>
      {editing ? (
        <PresetForm preset={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : null}
    </SettingsTab>
  );
}
