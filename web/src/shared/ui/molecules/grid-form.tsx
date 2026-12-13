import type { FormHTMLAttributes } from 'react';

/** Two-column form that stacks on smaller screens. */
export function GridForm(props: FormHTMLAttributes<HTMLFormElement>) {
  return <form noValidate className="grid min-w-0 gap-4 xl:grid-cols-2" {...props} />;
}
