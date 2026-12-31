import { Button, IconButton, Menu } from '@mikairo/ui';
import { Ellipsis, ListPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { StageDialog, TaskDialog } from '@/features/tasks/task-dialogs';
import { useTaskText } from '@/features/tasks/task-text';
import { takesChanges, type TaskList, type TaskOwner } from '@/features/tasks/use-tasks';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * What adds to a list of tasks (flow 22, steps 2 and 3), for the title line above it: a section in
 * the menu and a task in the button. A list that takes no more changes has neither.
 */
export function TaskActions({
  owner,
  list,
  today,
  timeZone,
  online,
}: {
  owner: TaskOwner;
  list: TaskList;
  today: LocalDate;
  timeZone: string;
  online: boolean;
}) {
  const { t } = useTranslation('tasks');
  const { explain } = useTaskText(today, timeZone);
  const [adding, setAdding] = useState<'stage' | 'task'>();
  if (!takesChanges(list, today)) return null;
  const offline = blockedBy(online ? undefined : t('offline'));
  const close = () => setAdding(undefined);
  return (
    <>
      <Menu
        label={t('more')}
        items={[
          {
            value: 'stage',
            label: t('stage.add'),
            icon: ListPlus,
            ...offline,
            onSelect: () => setAdding('stage'),
          },
        ]}
        trigger={
          <IconButton type="button" variant="secondary" icon={Ellipsis} aria-label={t('more')} />
        }
      />
      <Button type="button" icon={Plus} {...offline} onClick={() => setAdding('task')}>
        {t('add')}
      </Button>
      {adding === 'task' ? (
        <TaskDialog
          owner={owner}
          list={list}
          task={undefined}
          today={today}
          explain={explain}
          onClose={close}
        />
      ) : null}
      {adding === 'stage' ? <StageDialog owner={owner} explain={explain} onClose={close} /> : null}
    </>
  );
}
