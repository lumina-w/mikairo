import { Check } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import {
  categoryColorClass,
  categoryColors,
  type CategoryColor,
} from '@/shared/ui/atoms/category-colors';

/** 12 category swatches inside 44 px targets, 6 per row (Inputs: ColorPicker), radio group with arrow keys. */
export function ColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CategoryColor;
  onChange: (color: CategoryColor) => void;
}) {
  const { t } = useTranslation('categories');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, categoryColors.indexOf(value));

  function onKeyDown(event: KeyboardEvent) {
    const delta = { ArrowRight: 1, ArrowDown: 6, ArrowLeft: -1, ArrowUp: -6 }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const next = (index + delta + categoryColors.length) % categoryColors.length;
    const color = categoryColors[next];
    if (color) onChange(color);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className="grid w-fit grid-cols-6 gap-1">
      {categoryColors.map((color, i) => {
        const selected = color === value;
        const tone = categoryColorClass[color];
        return (
          <button
            key={color}
            ref={(element) => {
              refs.current[i] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={t(`colors.${tone.token}`)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(color)}
            onKeyDown={onKeyDown}
            className="inline-flex size-tap items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span
              className={cn(
                'inline-flex size-7 items-center justify-center rounded-full',
                tone.bg,
                selected && 'ring-2 ring-offset-[3px] ring-offset-surface',
                selected && tone.ring,
              )}
            >
              {selected ? (
                <Check size={14} strokeWidth={2.5} aria-hidden="true" className="text-white" />
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
