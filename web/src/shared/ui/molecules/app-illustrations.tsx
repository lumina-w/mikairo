import { Tag } from 'lucide-react';
import {
  EmptyArchiveIllustration,
  EmptyDashboardIllustration,
  VerifyEmailIllustration,
} from '@/shared/ui/atoms/svg.gen';

export function ArchiveEmptyArt() {
  return <EmptyArchiveIllustration className="size-40" />;
}
export function DashboardEmptyArt() {
  return <EmptyDashboardIllustration className="size-40" />;
}
export function VerifyEmailArt() {
  return <VerifyEmailIllustration className="size-24" />;
}
export function CategoryEmptyArt() {
  return <Tag size={48} strokeWidth={1.5} aria-hidden="true" className="text-primary-text" />;
}
