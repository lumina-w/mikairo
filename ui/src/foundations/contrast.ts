type Color = { channels: [number, number, number]; alpha: number };

function parseColor(value: string): Color {
  const match = value.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i);
  if (!match) throw new Error(`Unsupported color: ${value}`);
  return {
    channels: [parseInt(match[1]!, 16), parseInt(match[2]!, 16), parseInt(match[3]!, 16)],
    alpha: match[4] === undefined ? 1 : parseInt(match[4], 16) / 255,
  };
}

function luminance(channels: number[]) {
  const linear = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
}

export function contrastRatio(foreground: string, background: string) {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (bg.alpha !== 1) throw new Error('Contrast requires an opaque background.');
  const composite = fg.channels.map(
    (value, index) => value * fg.alpha + bg.channels[index]! * (1 - fg.alpha),
  );
  const values = [luminance(composite), luminance(bg.channels)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}
