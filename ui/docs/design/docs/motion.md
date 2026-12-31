# Motion & transitions

**Defaults:**
- Easing `cubic-bezier(0.2, 0, 0, 1)` (`ease-mikairo`) unless noted.
- Animate only `transform`, `opacity`, `background-color`, `border-color`, `width` (progress bars) and `stroke-dashoffset` (rings).

| # | Element | Trigger | Property | Duration | Easing | Notes |
|---|---|---|---|---|---|---|
| 1 | Habit status control | Log reaches a new status | `transform: scale(0.9 → 1)` | 150 ms | mikairo | `animate-check-pop`; icon swaps instantly |
| 2 | `ProgressBar` fill | `value` changes | `width`, `background-color` | 200 ms | mikairo | Color moves primary → success → achieve on threshold |
| 3 | `StreakFlame` | Streak increments | `transform: scale(0.8 → 1)`, size step | 200 ms | mikairo | `animate-flame-grow` |
| 4 | Coin "+N" | Coins earned | `translateY(8 → −16px)`, `opacity 0 → 1 → 0` | 250 ms | mikairo | `animate-coin-rise`, absolutely positioned over `CoinCounter` |
| 5 | `CoinCounter` number | Coins earned | count up (JS, rAF) | 250 ms | ease-out | Pill `bg-gold-soft` + `border-gold` for 600 ms |
| 6 | Card border highlight | Any log on the card | `border-color` → primary → back | 150 ms in, 150 ms out | mikairo | Subtle confirmation; skip if the status changed (1 covers it) |
| 7 | `Toast` | Show / hide | `translateY(8px → 0)`, `opacity` | 200 ms in / 150 ms out | mikairo / linear | Auto-dismiss 3.2 s |
| 8 | `BottomSheet` | Open | `translateY(16px → 0)`, `opacity` | 250 ms | mikairo | Scrim fades 150 ms linear; close reverses in 200 ms |
| 9 | `ConfirmDialog` | Open | `scale(0.98 → 1)`, `opacity` | 200 ms | mikairo | |
| 10 | Milestone disc | Milestone modal opens | `scale(0.6 → 1)`, `opacity` | 250 ms | mikairo | Then 3 sparks translate 12–20 px outward and fade over 400 ms, **once**; coins count up. No confetti, no sound. |
| 11 | `FocusTimer` ring | Every second | `stroke-dashoffset` | none (stepwise) | — | No CSS transition, to avoid drift; ring color changes over 250 ms between phases |
| 12 | Phase change (focus ↔ break) | Timer hits 0 | ring color, label | 250 ms | mikairo | Plus a toast, plus a system notification if permitted and the page is hidden |
| 13 | `SyncIndicator` syncing | Outbox flush in flight | `rotate(360deg)` | 1400 ms loop | linear | `animate-sync` |
| 14 | `Skeleton` | Loading | `opacity 1 ↔ 0.6` | 1200 ms loop | ease-in-out | `animate-skeleton` |
| 15 | Switch thumb | Toggle | `left` / `translateX` | 150 ms | mikairo | Track color 150 ms |
| 16 | `SegmentedControl` thumb | Selection | `translateX` of selected bg | 150 ms | mikairo | |
| 17 | Route change (mobile) | Navigation | content `opacity 0 → 1` | 150 ms | linear | No slide transitions between tabs |
| 18 | `MiniTimer` | Session starts / ends | `translateY(8px → 0)`, `opacity` | 200 ms | mikairo | |
| 19 | Theme switch | Preference change | `background-color`, `color` on `html` | 200 ms | linear | Disable transitions during the first paint |
| 20 | `Popover` | Open / close | `translateY(-8px → 0)` from its trigger, `opacity`; on a phone `translateY(16px → 0)` with its scrim | 250 ms | mikairo | Close plays the same way back on an inert copy |
| 21 | `Tooltip` | Open / close | `opacity` | 150 ms | linear in / mikairo out | Never two bubbles at once |

## Reduced motion
With `@media (prefers-reduced-motion: reduce)`:
- **Removed:** every `scale`, `translate` and `rotate` animation, the sparks, the count-up (show the final value) and the skeleton pulse.
- **Kept:** opacity fades, capped at 150 ms. Progress width and color changes become instant.
- **Sync indicator:** stops spinning; the label "Sincronizando…" carries the state.

Implementation: `tokens.css` already zeroes `--k-dur-*`. Gate JS animations with `useReducedMotion()`, either a `matchMedia` hook or `framer-motion`'s hook if you adopt it.
