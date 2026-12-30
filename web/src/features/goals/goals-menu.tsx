import { SectionMenu } from '@mikairo/ui';
import { useContext, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { GOAL_VIEWS, type GoalView } from '@/features/goals/goal-standing';
import { type SectionRegistry, SectionRegistryContext } from '@/features/today/section-registry';
import { goToSection } from '@/features/today/today-section-menu';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';

interface GoalsMenuProps {
  view: GoalView;
  /** How many goals each tab has. */
  counts: Readonly<Record<GoalView, number>>;
  onView: (view: GoalView) => void;
}

/**
 * The menu of Goals, for the title line: what has to be closed, the groups of the open tab and the
 * other tabs, each with how many goals it has.
 */
export function GoalsMenu(props: GoalsMenuProps) {
  const registry = useContext(SectionRegistryContext);
  return registry && <Menu registry={registry} {...props} />;
}

function Menu({ registry, view, counts, onView }: GoalsMenuProps & { registry: SectionRegistry }) {
  const { t } = useTranslation('goals');
  const reducedMotion = useReducedMotion();
  const shown = useSyncExternalStore(registry.subscribe, registry.items);
  const open = shown.find(({ key }) => key === 'goals');
  const others = shown.filter((item) => item !== open);
  return (
    <SectionMenu
      label={t('menu')}
      current="goals"
      items={[
        ...others,
        ...GOAL_VIEWS.map((item) => ({
          label: t(`views.${item}`),
          progress: t('count', { count: counts[item] }),
          ...(item === view ? { key: 'goals', items: open?.items ?? [] } : { key: `view/${item}` }),
        })),
      ]}
      onSelect={(key) => {
        const other = GOAL_VIEWS.find((item) => key === `view/${item}`);
        if (other) onView(other);
        else goToSection(registry, key, reducedMotion ? 'instant' : 'smooth');
      }}
    />
  );
}
