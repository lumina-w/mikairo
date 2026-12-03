import { googleMark } from '../../assets';

export interface GoogleMarkProps {
  size?: number;
  className?: string;
}

export function GoogleMark({ size = 18, className }: GoogleMarkProps) {
  return (
    <img
      alt=""
      aria-hidden="true"
      className={className}
      height={size}
      src={googleMark}
      width={size}
    />
  );
}
