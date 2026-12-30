import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { nameIn } from '@/features/habits/habit-list/habit-groups';

/** The name of a life area by its key, in the reader's language; nothing until the tree is read. */
export type AreaName = (key: string) => string | undefined;

export function useAreaName(): AreaName {
  const { i18n } = useTranslation();
  const tree = useLifeTree();
  return (key) => {
    const area = tree.data?.find((item) => item.key === key);
    return area && nameIn(area, i18n.language);
  };
}
