import type { ReactNode } from 'react';

export function AuthFooter({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  const text = <p>{children}</p>;
  return extra ? (
    <div className="flex flex-col items-center gap-3">
      {text}
      {extra}
    </div>
  ) : (
    text
  );
}
