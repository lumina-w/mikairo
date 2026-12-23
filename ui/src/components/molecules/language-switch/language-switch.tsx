import { useId } from 'react';
import { Text } from '@/components/atoms/text/text';
import {
  SegmentedControl,
  type SegmentedControlOption,
  type SegmentedControlOptions,
  type SegmentedControlSize,
} from '@/components/molecules/segmented-control/segmented-control';
import { cn } from '@/lib/cn';

export type LanguageSwitchDisplay = 'name' | 'code';

export interface LanguageSwitchLanguage {
  /**
   * A short code shown when `display` is `code`, such as "ES". The language's `name` must start
   * with it, so a speech user can say what they see.
   */
  code: string;
  /** The name of the language written in that language, such as "Español" or "English". */
  name: string;
  /**
   * The BCP 47 code of the language, such as `es`: the value `onChange` reports and the `lang` of
   * the option, so a screen reader speaks its name in its own language.
   */
  value: string;
}

export interface LanguageSwitchProps {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The language selected first when the switch is uncontrolled. */
  defaultValue?: string;
  /**
   * `name` shows each language by its full name, as onboarding and settings do; `code` shows the
   * short code, as the header of the auth screens does, and keeps the name for assistive technology.
   */
  display?: LanguageSwitchDisplay;
  /**
   * @deprecated With `display="name"` the switch always fills its container, and with
   * `display="code"` it keeps its own width, so this prop is ignored; it goes once the product
   * stops passing it.
   */
  fullWidth?: boolean;
  /**
   * Hides the label from sight and names the group with `aria-label` instead, for a header where
   * the switch stands alone.
   */
  hideLabel?: boolean;
  /**
   * The name of the group, passed by the product in its language, such as "Language". It is shown
   * above the switch, or only read with `hideLabel`.
   */
  label: string;
  /** The two languages of the product, each named in its own language. */
  languages: [LanguageSwitchLanguage, LanguageSwitchLanguage];
  /** The form field name, when the switch sits in a form. */
  name?: string;
  /** Called with the `value` of the language the person selects. */
  onChange?: (value: string) => void;
  /** The control height: `sm` (36 px) or `md` (44 px), both with a 44 px hit area. */
  size?: SegmentedControlSize;
  /** The selected language when the switch is controlled; pair it with `onChange`. */
  value?: string;
}

/**
 * The es and en switch of the auth screens, onboarding and settings: a SegmentedControl with one
 * option per language, each with its own `lang`, so a screen reader speaks "Español" in Spanish
 * and "English" in English. The language applies at once; there is nothing to submit.
 */
export function LanguageSwitch({
  className,
  defaultValue,
  display = 'name',
  hideLabel = false,
  label,
  languages,
  name,
  onChange,
  size = 'md',
  value,
}: LanguageSwitchProps) {
  const labelId = useId();
  const option = (language: LanguageSwitchLanguage): SegmentedControlOption => ({
    value: language.value,
    label: display === 'code' ? language.code : language.name,
    ariaLabel: display === 'code' ? language.name : undefined,
    lang: language.value,
  });
  const options: SegmentedControlOptions = [option(languages[0]), option(languages[1])];
  const control = {
    defaultValue,
    name,
    onValueChange: onChange,
    options,
    size,
    value,
  };

  if (hideLabel) {
    return (
      <SegmentedControl
        aria-label={label}
        className={cn(display === 'code' && 'w-fit', className)}
        {...control}
      />
    );
  }
  return (
    <div
      className={cn('flex flex-col gap-inline', display === 'code' ? 'w-fit' : 'w-full', className)}
    >
      <Text as="span" variant="label" id={labelId}>
        {label}
      </Text>
      <SegmentedControl aria-labelledby={labelId} {...control} />
    </div>
  );
}
