import { Link, type LinkProps } from 'react-router';

const variants = {
  action: 'inline-flex min-h-tap items-center font-semibold',
  actionIcon: 'inline-flex min-h-tap items-center gap-2 font-semibold',
  center: 'self-center text-sm font-semibold',
  inline: 'font-semibold',
  end: 'self-end text-sm font-semibold',
} as const;

export function AppLink({
  variant = 'inline',
  ...props
}: LinkProps & { variant?: keyof typeof variants }) {
  return <Link className={variants[variant]} {...props} />;
}
