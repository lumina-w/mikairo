import { SelectField } from '@mikairo/ui';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

const ALL = 'all';

/**
 * The one filter of a history, with the kinds its rows have; a history of a single kind has none.
 * A kind that goes away with its last row filters nothing.
 */
export function useHistoryFilter<Row, Kind extends string>({
  rows,
  kindOf,
  label,
  nameOf,
  onChange,
}: {
  rows: readonly Row[];
  kindOf: (row: Row) => Kind;
  label: string;
  nameOf: (kind: Kind) => string;
  /** Goes back to the first page. */
  onChange?: () => void;
}): { filtered: readonly Row[]; filter: ReactNode } {
  const { t } = useTranslation('habitDetail');
  const [picked, setPicked] = useState<string>(ALL);
  const kinds = [...new Set(rows.map(kindOf))];
  const kind = kinds.find((value) => value === picked);
  return {
    filtered: kind ? rows.filter((row) => kindOf(row) === kind) : rows,
    filter:
      kinds.length > 1 ? (
        <SelectField
          label={label}
          placeholder={t('history.all')}
          labels={{ empty: t('history.noOptions') }}
          options={[
            { value: ALL, label: t('history.all') },
            ...kinds.map((value) => ({ value, label: nameOf(value) })),
          ]}
          value={kind ?? ALL}
          onValueChange={(value) => {
            setPicked(value);
            onChange?.();
          }}
        />
      ) : null,
  };
}
