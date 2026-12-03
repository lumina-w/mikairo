import type { ImgHTMLAttributes } from 'react';
import {
  kairoIsotype,
  kairoIsotypeDark,
  kairoIsotypeMono,
  kairoIsotypeOnPrimary,
  kairoLogo,
  kairoLogoDark,
  kairoLogoOnPrimary,
} from '../../assets';
import { cn } from '../../lib/cn';

export type BrandVariant = 'default' | 'dark' | 'mono' | 'on-primary';
export type LogoVariant = Exclude<BrandVariant, 'mono'>;

interface BrandAssetProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  variant?: BrandVariant;
}

interface LogoAssetProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  variant?: LogoVariant;
}

const isotypeAssets: Record<BrandVariant, string> = {
  default: kairoIsotype,
  dark: kairoIsotypeDark,
  mono: kairoIsotypeMono,
  'on-primary': kairoIsotypeOnPrimary,
};

const logoAssets: Record<LogoVariant, string> = {
  default: kairoLogo,
  dark: kairoLogoDark,
  'on-primary': kairoLogoOnPrimary,
};

export interface MikairoIsotypeProps extends BrandAssetProps {
  alt: string;
  size?: number;
}

export function MikairoIsotype({
  alt,
  variant = 'default',
  size = 28,
  className,
  ...props
}: MikairoIsotypeProps) {
  return (
    <img
      alt={alt}
      className={cn('mk-brand-mark', className)}
      height={size}
      src={isotypeAssets[variant]}
      width={size}
      {...props}
    />
  );
}

export interface MikairoLogoProps extends LogoAssetProps {
  alt: string;
  width?: number;
}

export function MikairoLogo({
  alt,
  variant = 'default',
  width = 140,
  className,
  ...props
}: MikairoLogoProps) {
  return (
    <img
      alt={alt}
      className={cn('mk-brand-logo', className)}
      src={logoAssets[variant]}
      width={width}
      {...props}
    />
  );
}
