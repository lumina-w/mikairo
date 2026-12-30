import { Stack, TaskRow, type TaskRowEditProps } from '@mikairo/ui';

/** The items of a list on a day; read only, with its reason, on a day that cannot be ticked. */
export function RoutineItems({
  name,
  items,
  readOnlyReason,
  onTick,
}: {
  name: string;
  items: readonly { id: string; text: string; done: boolean }[];
  readOnlyReason: string | undefined;
  onTick: (item: string, done: boolean) => void;
}) {
  const edit: TaskRowEditProps = readOnlyReason ? { readOnly: true as const, readOnlyReason } : {};
  return (
    <Stack as="ul" gap={1} aria-label={name}>
      {items.map((item) => (
        <TaskRow
          key={item.id}
          as="li"
          title={item.text}
          done={item.done}
          onDoneChange={(next) => onTick(item.id, next)}
          {...edit}
        />
      ))}
    </Stack>
  );
}
