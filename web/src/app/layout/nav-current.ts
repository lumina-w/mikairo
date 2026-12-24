/** The same match as a NavLink: the page itself or one below it. */
export function isCurrent(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(`${to}/`);
}
