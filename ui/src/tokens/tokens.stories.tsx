import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from '../tokens/tokens.json';

const colorNameOverrides: Record<string, string> = {
  bg: 'background',
  header: 'header-background',
  text: 'text-primary',
  'text-2': 'text-secondary',
  'text-3': 'text-tertiary',
  ember: 'accent-ember',
  'ember-text': 'accent-ember-text',
  'ember-soft': 'accent-ember-subtle',
  'on-ember': 'on-accent-ember',
  gold: 'accent-gold',
  'gold-text': 'accent-gold-text',
  'gold-soft': 'accent-gold-subtle',
  'gold-ring': 'accent-gold-ring',
  achieve: 'achievement',
  'on-achieve': 'on-achievement',
  manual: 'manual-entry',
  'toast-bg': 'toast-background',
  'toast-fg': 'toast-foreground',
  'term-bg': 'terminal-background',
  'term-border': 'terminal-border',
  'term-line': 'terminal-line',
  'term-text': 'terminal-text',
  'term-dim': 'terminal-text-muted',
  'term-accent': 'terminal-accent',
  'heat-0': 'heatmap-0',
  'heat-1': 'heatmap-1',
  'heat-2': 'heatmap-2',
  'heat-3': 'heatmap-3',
  'heat-4': 'heatmap-4',
};

const meta = {
  title: 'Foundations/Tokens',
  parameters: {
    docs: {
      description: {
        component:
          'Mikairo design tokens are the shared source for color, typography, spacing, shape, elevation, and motion across the product.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Color tokens shown as swatches. Use the Storybook theme selector to inspect light and dark values.',
      },
    },
  },
  render: () => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Object.keys(tokens.color.light).map((name) => {
        const tokenName = colorNameOverrides[name] ?? name;
        return (
          <li
            className="border border-border bg-surface p-3 text-caption text-ink"
            key={name}
            style={{ borderRadius: 'var(--mk-radius-control)' }}
          >
            <span
              aria-hidden="true"
              className="mb-2 block h-10 border border-border"
              style={{
                background: `var(--mk-color-${tokenName})`,
                borderRadius: 'var(--mk-radius-control)',
              }}
            />
            <code>--mk-color-{tokenName}</code>
          </li>
        );
      })}
    </ul>
  ),
};

export const Typography: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Typography tokens rendered with their actual family, size, and weight.',
      },
    },
  },
  render: () => (
    <div className="grid gap-4">
      {Object.entries(tokens.font.size).map(([name, style]) => (
        <div className="grid gap-1 border-b border-border pb-4" key={name}>
          <p className="text-xs text-ink-2">
            {name} · {style.size} · line {style.lineHeight}
          </p>
          <p
            style={{
              fontFamily: 'var(--mk-font-family-sans)',
              fontWeight: 500,
              fontSize: style.size,
              lineHeight: style.lineHeight,
            }}
          >
            Organiza tu semana a tu manera
          </p>
        </div>
      ))}
    </div>
  ),
};

export const Spacing: Story = {
  parameters: {
    docs: {
      description: { story: 'Spacing scale used to keep layouts and component gaps consistent.' },
    },
  },
  render: () => (
    <div className="grid max-w-2xl gap-3">
      {Object.entries(tokens.space).map(([name, value]) => (
        <div className="grid grid-cols-[4rem_1fr_4rem] items-center gap-3 text-sm" key={name}>
          <code className="text-ink-2">{name}</code>
          <span
            className="h-3 bg-primary"
            style={{ width: value, borderRadius: 'var(--mk-radius-full)' }}
          />
          <code className="text-ink-2">{value}</code>
        </div>
      ))}
    </div>
  ),
};

export const ShapeAndMotion: Story = {
  parameters: {
    docs: {
      description: { story: 'Corner, elevation, and motion tokens used by Mikairo components.' },
    },
  },
  render: () => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      <section className="grid gap-3 sm:col-span-2 lg:col-span-3">
        <h2 className="text-lg font-semibold text-ink">Corner radius</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Object.entries(tokens.radius).map(([name, value]) => (
            <div className="grid gap-2" key={name}>
              <span
                className="grid h-20 place-items-center border border-border bg-surface"
                style={{ borderRadius: value }}
              />
              <code className="text-xs text-ink-2">
                radius.{name}: {value}
              </code>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3 sm:col-span-2 lg:col-span-3">
        <h2 className="text-lg font-semibold text-ink">Elevation</h2>
        <div className="flex flex-wrap gap-6">
          {Object.entries(tokens.shadow).map(([theme, shadows]) => (
            <div className="grid gap-3" data-theme={theme} key={theme}>
              <h3 className="font-semibold capitalize text-ink">{theme}</h3>
              <div className="flex flex-wrap gap-6">
                {Object.entries(shadows).map(([name, value]) => (
                  <div
                    className="border border-border bg-surface p-5 text-xs text-ink-2"
                    key={name}
                    style={{ borderRadius: 'var(--mk-radius-card)', boxShadow: value }}
                  >
                    shadow.{name}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3 sm:col-span-2 lg:col-span-3">
        <h2 className="text-lg font-semibold text-ink">Motion</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(tokens.motion).map(([group, values]) => (
            <div className="grid gap-2" key={group}>
              <h3 className="font-semibold capitalize text-ink">{group}</h3>
              {Object.entries(values).map(([name, value]) => (
                <code className="text-xs text-ink-2" key={name}>
                  motion.{group}.{name}: {value}
                </code>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  ),
};
