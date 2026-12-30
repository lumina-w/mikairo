# Mi Kairo MVP · Nota de handoff para frontend (React + Tailwind)

Fuente visual: `mikairo-direccion-visual.dc.html` (guía), `mikairo-componentes.dc.html` (librería) y las pantallas `mikairo-*.dc.html`. Todo valor de este documento sale de ahí.

## Contents

<!-- toc -->
- [1. Tokens → variables CSS](#1-tokens--variables-css)
- [2. Tailwind (`tailwind.config.ts`)](#2-tailwind-tailwindconfigts)
- [3. Breakpoints y layout](#3-breakpoints-y-layout)
- [4. Componentes (nombres y variantes)](#4-componentes-nombres-y-variantes)
- [5. Movimiento](#5-movimiento)
- [6. Offline y sincronización](#6-offline-y-sincronización)
- [7. i18n](#7-i18n)
- [8. Accesibilidad](#8-accesibilidad)
<!-- tocstop -->

## 1. Tokens → variables CSS

Se definen en `:root` (claro) y en `[data-theme="dark"]`. Para "según el sistema": sin atributo, con `@media (prefers-color-scheme: dark)` aplicando los valores oscuros.

```css
:root {
  /* neutrales */
  --k-bg: #F7F8FA;        --k-surface: #FFFFFF;   --k-elevated: #FFFFFF;
  --k-sunken: #F1F3F6;    --k-border: #E4E7EC;    --k-track: #EBEEF2;
  --k-text: #101828;      --k-text-2: #475467;    --k-text-3: #667085;
  /* primario */
  --k-primary: #0E7C7B;   --k-on-primary: #FFFFFF; --k-primary-hover: #0A6A69;
  --k-primary-soft: #E4F2F1; --k-primary-text: #0E7C7B; --k-focus-ring: rgb(14 124 123 / .28);
  /* acentos: base (iconos, rellenos, texto grande) + -text (texto pequeño) + -soft (fondos) */
  --k-ember: #F26B3A;     --k-ember-text: #B8441A;   --k-ember-soft: #FDEEE7;
  --k-gold: #F2B53A;      --k-gold-ring: #D99A1E;    --k-gold-text: #8A5A00;  --k-gold-soft: #FDF4DE;
  --k-success: #2FA36B;   --k-on-success: #FFFFFF;   --k-success-text: #1B7A4C; --k-success-soft: #E5F5EC;
  --k-achieve: #0B7D49;   --k-on-achieve: #FFFFFF;
  --k-warning: #D9902B;   --k-warning-text: #8F5A0E; --k-warning-soft: #FBF1E1;
  --k-danger: #E5484D;    --k-danger-strong: #C4323A; --k-danger-text: #C4323A; --k-danger-soft: #FDECEC;
  --k-info: #3E7BFA;      --k-info-text: #2B62D9;    --k-info-soft: #E8F0FF;
  --k-manual: #9ED3CF;    /* tiempo manual en gráficas planeado/registrado */
  --k-scrim: rgb(16 24 40 / .45);
  /* mapa de calor 0–4 */
  --k-heat-0: #EEF1F4; --k-heat-1: #C4E4E1; --k-heat-2: #82C9C4; --k-heat-3: #34A19C; --k-heat-4: #0E7C7B;
  /* sombras (solo claro) */
  --k-shadow-sm: 0 1px 2px rgb(16 24 40 / .06);
  --k-shadow-md: 0 4px 12px -2px rgb(16 24 40 / .10), 0 2px 4px -2px rgb(16 24 40 / .06);
  --k-shadow-lg: 0 20px 32px -8px rgb(16 24 40 / .16), 0 6px 10px -4px rgb(16 24 40 / .06);
}
[data-theme="dark"] {
  --k-bg: #0B1220;        --k-surface: #121A2B;   --k-elevated: #18233A;
  --k-sunken: #1C2840;    --k-border: #24314D;    --k-track: #24314D;
  --k-text: #F2F4F7;      --k-text-2: #98A2B3;    --k-text-3: #7D8799;
  --k-primary: #2DB7B1;   --k-on-primary: #06201F; --k-primary-hover: #4FD1CB;
  --k-primary-soft: #103337; --k-primary-text: #4FD1CB; --k-focus-ring: rgb(79 209 203 / .35);
  --k-ember: #FF8A5C;     --k-ember-text: #FF9C75;   --k-ember-soft: #3A2219;
  --k-gold: #F5C35C;      --k-gold-ring: #D9A23A;    --k-gold-text: #F5C35C;  --k-gold-soft: #352B16;
  --k-success: #4CC38A;   --k-on-success: #05261A;   --k-success-text: #5FD39B; --k-success-soft: #12302A;
  --k-achieve: #3BD98F;   --k-on-achieve: #05261A;
  --k-warning: #E9A949;   --k-warning-text: #E9A949; --k-warning-soft: #352812;
  --k-danger: #F2666A;    --k-danger-strong: #D93C42; --k-danger-text: #FF8589; --k-danger-soft: #3A1A20;
  --k-info: #6E9BFF;      --k-info-text: #8CB0FF;    --k-info-soft: #16244A;
  --k-manual: #1B5C5C;    --k-scrim: rgb(3 6 12 / .6);
  --k-heat-0: #1C2840; --k-heat-1: #123F3F; --k-heat-2: #17676A; --k-heat-3: #1F9692; --k-heat-4: #43CCC6;
  --k-shadow-sm: none; --k-shadow-md: none; --k-shadow-lg: 0 20px 32px -8px rgb(0 0 0 / .4);
}
```

Reglas:
- **Texto pequeño (<18px) usa siempre la variante `-text`.** La base de Ember, Gold, Success y Warning no llega a 4.5:1 sobre blanco.
- **En oscuro, la elevación** se marca con `surface` → `elevated` → `#1F2C47` (overlay), no con sombras.
- **Categorías (12):** `#2E90FA #6172F3 #9E77ED #D444F1 #F0607A #EF6820 #CA8504 #669F2A #17B26A #0E9384 #0BA5C4 #7A8699`. Son las mismas en ambos modos y siempre van con el nombre de la categoría al lado.

## 2. Tailwind (`tailwind.config.ts`)

```ts
const v = (n: string) => `var(--k-${n})`;
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'), surface: v('surface'), elevated: v('elevated'), sunken: v('sunken'),
        border: v('border'), track: v('track'),
        ink: { DEFAULT: v('text'), 2: v('text-2'), 3: v('text-3') },
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), soft: v('primary-soft'), text: v('primary-text'), on: v('on-primary') },
        ember:   { DEFAULT: v('ember'), text: v('ember-text'), soft: v('ember-soft') },
        gold:    { DEFAULT: v('gold'), ring: v('gold-ring'), text: v('gold-text'), soft: v('gold-soft') },
        success: { DEFAULT: v('success'), text: v('success-text'), soft: v('success-soft'), on: v('on-success') },
        achieve: { DEFAULT: v('achieve'), on: v('on-achieve') },
        warning: { DEFAULT: v('warning'), text: v('warning-text'), soft: v('warning-soft') },
        danger:  { DEFAULT: v('danger'), strong: v('danger-strong'), text: v('danger-text'), soft: v('danger-soft') },
        info:    { DEFAULT: v('info'), text: v('info-text'), soft: v('info-soft') },
        heat: { 0: v('heat-0'), 1: v('heat-1'), 2: v('heat-2'), 3: v('heat-3'), 4: v('heat-4') },
        manual: v('manual'), scrim: v('scrim'),
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs: ['12px', '16px'], sm: ['14px', '20px'], base: ['16px', '24px'], lg: ['18px', '26px'],
        xl: ['20px', '28px'], '2xl': ['24px', '32px'], '3xl': ['30px', '38px'], '4xl': ['36px', '44px'],
      },
      spacing: { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px', 6: '24px', 8: '32px', 10: '40px', 12: '48px', tap: '44px' },
      borderRadius: { control: '8px', card: '12px', sheet: '16px' },
      boxShadow: { sm: v('shadow-sm'), md: v('shadow-md'), lg: v('shadow-lg'), focus: `0 0 0 3px ${v('focus-ring')}` },
      transitionTimingFunction: { mikairo: 'cubic-bezier(.2,0,0,1)' },
      transitionDuration: { micro: '150ms', base: '200ms', sheet: '250ms' },
      screens: { sm: '360px', md: '768px', lg: '1024px', xl: '1440px' },
    },
  },
};
```

- **Cifras:** usa `tabular-nums` en todo número: temporizador, KPIs, contadores y monedas.
- **Iconos:** `lucide-react` con `strokeWidth={1.75}`, 20 px en la interfaz y 22–24 px en la navegación.

## 3. Breakpoints y layout

| Rango | Navegación | Notas |
|---|---|---|
| 360–767 | Barra inferior de 5 destinos (Hoy, Calendario, Sesiones, Dashboard, Más) | Diseño a 390, verificado a 360. Mini temporizador flotante a 8 px sobre la barra. |
| 768–1023 | Riel lateral de 72 px solo con iconos y `aria-label` | Tarjetas en 2 columnas; el panel lateral de Hoy baja debajo. |
| ≥1024 | Barra lateral de 240 px con Semana visible | Encabezado de 64 px con el mini temporizador dentro. Hoy usa `1fr + 360px`. |

- **Encabezado global, siempre visible:** "Semana N · rango", indicador de sincronización y contador de monedas.
- **Texto al 200 %:** nada de alturas fijas en contenedores con texto. Las pastillas usan `white-space: nowrap` y sus filas, `flex-wrap`.

## 4. Componentes (nombres y variantes)

| Componente | Props clave | Estados |
|---|---|---|
| `HabitCard` | `variant: check \| quantity \| multi \| negative \| calendar`, `period?`, `min`, `goal`, `value`, `streak` | `pending`, `in-progress`, `min-met`, `goal-met`, `missed`, `protected`, más la marca `pendingSync` |
| `ProgressBar` | `value`, `min`, `goal` | Relleno: primary → success al llegar al mínimo → achieve al llegar al objetivo. Dos marcas: mínimo y objetivo. |
| `PeriodCounter` | `done`, `target`, `scheduledDays[]` | |
| `StreakFlame` | `days` | Tamaño 14/16/20/26 según 1–6, 7–29, 30–89 y 90+ días. Con 0 días, gris. |
| `CoinCounter`, `StreakShield` | `balance`, `owned`, `max` | |
| `Heatmap` | `cells[]`, `weeks`, `cellSize` | `aria-label` por celda y tooltip; alternativa de tabla con "Ver como tabla". |
| `BarList`, `Donut`, `TrendLine`, `PlannedVsLogged`, `KpiCard` | | Cada gráfica tiene su `<table>` alternativa (sr-only o con toggle). |
| `FocusTimer` | `phase: focus \| break \| paused`, `remaining`, `cycle`, `cycles` | Enfoque en Ember, descanso en Teal, pausa en text-3. Atajo: Espacio = pausa. |
| `MiniTimer` | `placement: floating \| header` | |
| `SegmentedControl`, `Chip`, `DayPicker`, `ColorPicker`, `Switch`, `NumberWithUnit`, `TimeChip` | | Foco visible con `shadow-focus` en todos. |
| `Toast`, `Banner`, `SyncIndicator`, `ConfirmDialog`, `BottomSheet` | | Sync: `synced`, `syncing`, `pending`, `error` (este último con reintento). |
| `EmptyState`, `Skeleton` | | Un solo CTA por estado vacío. |

**Gramática de estados:** cada estado lleva icono y texto. Pendiente = ○, en progreso = reloj, mínimo = ✓, objetivo = ✓✓, no cumplido = –, protegido = escudo, sin sincronizar = nube tachada.

## 5. Movimiento

- **Check, chips y hover (150 ms, `ease-mikairo`):** el icono escala de 0.9 a 1.
- **Progreso (200 ms):** la barra anima su `width` y la llama crece de 0.8 a 1.
- **Moneda ganada (250 ms):** un "+N" sube al contador y el número cuenta hasta el total.
- **Hojas y modales (250 ms):** entran con `translateY(16px)` y se desvanecen. El scrim aparece en 150 ms.
- **Hitos:** el disco escala de 0.6 a 1 y salen 3 chispas una sola vez. Sin confeti ni sonido.
- **Skeleton:** pulso de opacidad de 1 a 0.6, con ciclo de 1,2 s.
- **`prefers-reduced-motion: reduce`:** se anula toda escala, traslación y partícula, y queda un fundido de 150 ms. El temporizador se actualiza sin animar el anillo.

## 6. Offline y sincronización

- **Registrar sin conexión:** primero se escribe en IndexedDB y después en la cola de sync. La tarjeta muestra la pastilla "Sin sincronizar" y el encabezado pasa a nube tachada en `warning-text`.
- **Al recuperar la conexión:** estado `syncing` (icono girando), y luego un toast "Sincronizado. Todo al día." Si falla, banner `danger-soft` con "Reintentar". Los registros nunca se pierden.
- **Sesión expirada:** modal que conserva la cola local y pide volver a iniciar sesión.

## 7. i18n

- **Idiomas:** ES (principal) y EN desde el día 1. Las cadenas EN más largas se verificaron en Hoy, Sesiones y Dashboard.
- **Formatos según el idioma:** ES usa `1,5 L`, `43 %` y `1.020`; EN usa `1.5 L`, `43%` y `1,020`. Usa `Intl.NumberFormat`.
- **Semanas:** el número de semana y el inicio salen de la preferencia del usuario (lunes, domingo o sábado), no del locale.

## 8. Accesibilidad

- **Contraste:** WCAG 2.2 AA verificado con los pares de la guía.
- **Áreas táctiles:** mínimo 44 × 44 px.
- **Semántica:**
  - Celdas de cuadrículas con `role="table"` / `grid`.
  - `role="switch"`, `radiogroup` y `progressbar`, siempre con `aria-label` descriptivo.
  - El temporizador usa `role="timer"` y anuncia los cambios de fase con `aria-live="polite"`.
- **Orden de lectura:** encabezado → resumen → bloques → hábitos pendientes → hábitos cumplidos → hábitos a dejar.
