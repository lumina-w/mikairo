import type { Decorator } from '@storybook/react-vite';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** The screen a desktop preview draws: a common laptop window. */
export const desktopScreen = { width: 1280, height: 720 } as const;

/**
 * Draws its content on a real 1280 px wide screen and scales that screen to the width it is given,
 * so a desktop layout keeps its true proportions at any column width. The screen is 720 px high,
 * or as high as its content with `height="auto"`, for a part of a page such as the AppHeader. The
 * transform makes the screen the containing block of what is fixed inside it (the AppShell bars).
 */
export function DesktopFrame({
  children,
  height = 'screen',
}: {
  children: ReactNode;
  height?: 'screen' | 'auto';
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ scale: number; height: number }>({
    scale: 1,
    height: desktopScreen.height,
  });

  useLayoutEffect(() => {
    const frame = outer.current;
    const screen = inner.current;
    if (!frame || !screen) return;
    const measure = () => {
      const scale = frame.clientWidth / desktopScreen.width || 1;
      setBox({ scale, height: screen.offsetHeight * scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={outer}
      data-desktop-frame=""
      className="relative w-full self-stretch overflow-hidden"
      style={{ height: box.height }}
    >
      <div
        ref={inner}
        className="absolute top-0 left-0 origin-top-left overflow-hidden bg-bg text-fg"
        style={{
          width: desktopScreen.width,
          height: height === 'screen' ? desktopScreen.height : undefined,
          transform: `scale(${box.scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** The story decorator of every desktop preview: the story on a {@link DesktopFrame} screen. */
export const desktopFrame: Decorator = (Story) => (
  <DesktopFrame>
    <Story />
  </DesktopFrame>
);

/**
 * The meta decorator of a page layout: the story in a phone-wide box, or on a {@link DesktopFrame}
 * screen when the story sets `parameters: { desktop: true }`. One decorator decides, so a desktop
 * story never ends up inside the phone box. `desktop.className` wraps the story on the screen, such
 * as the padding of a content column; `desktop.height` is `auto` for a part of a page.
 */
export function deviceFrame(
  phone: string,
  desktop: { className?: string; height?: 'screen' | 'auto' } = {},
): Decorator {
  return function DeviceFrame(Story, { parameters }) {
    if (!parameters.desktop)
      return (
        <div className={phone}>
          <Story />
        </div>
      );
    return (
      <DesktopFrame height={desktop.height}>
        {desktop.className ? (
          <div className={desktop.className}>
            <Story />
          </div>
        ) : (
          <Story />
        )}
      </DesktopFrame>
    );
  };
}
