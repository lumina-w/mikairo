import type { User } from '@/features/account/use-me';

/** The name of the account, or the start of its email while it has none. */
export function shownName(user: Pick<User, 'display_name' | 'email'>): string {
  return user.display_name || user.email.split('@')[0] || user.email;
}
