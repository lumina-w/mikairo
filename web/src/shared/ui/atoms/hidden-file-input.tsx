import { forwardRef, type InputHTMLAttributes } from 'react';

export const HiddenFileInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>
>(function HiddenFileInput(props, ref) {
  return <input ref={ref} type="file" className="sr-only" {...props} />;
});
