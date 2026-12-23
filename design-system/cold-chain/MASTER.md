# Cold Chain · Frontend design system

## Product direction

An operations dashboard for cold-chain monitoring. Operators need to scan sensor state quickly, understand temperature excursions, and coordinate a response. Use a calm, light Swiss-style interface with high contrast, precise data typography, restrained status color, and no decorative motion.

## Palette

| Role | Token | Value |
| --- | --- | --- |
| App canvas | `--cc-canvas` | `#F5F7F9` |
| Surface | `--cc-surface` | `#FFFFFF` |
| Main text | `--cc-ink` | `#152536` |
| Secondary text | `--cc-muted` | `#607080` |
| Border | `--cc-line` | `#E2E8ED` |
| Primary action | `--cc-primary` | `#087E8B` |
| Primary hover | `--cc-primary-dark` | `#086873` |
| Success | `--cc-success` | `#19704C` |
| Warning | `--cc-warning` | `#9A5A0A` |
| Critical | `--cc-danger` | `#B43C3C` |

Keep status labels and text alongside color. Use red only for active incidents or errors; green only for healthy or confirmed states; amber for stale readings or caution. Normal surfaces stay white with a fine cool-gray border and minimal shadow.

## Type and layout

- Use Adwaita Sans where available, then Avenir Next, Segoe UI Variable, and the system sans-serif stack. Avoid external font loading in the operational app.
- Page titles: 24–30 px, semibold, tight tracking. Body: 13–14 px. Dense metadata: 10–12 px, with readable contrast.
- Use a 4/8 px spacing rhythm, 8–12 px surface radii, and tabular numerals for readings and counts.
- Desktop shell: fixed 250 px navigation rail, fluid main area capped around 1440 px. At 860 px, replace it with a compact header and collapsible navigation.
- Prefer grid and predictable alignment. Cards should be quiet; hover must not move content.

## Interaction

- Live data should show that it refreshes and distinguish absent or stale measurements from a healthy fresh reading.
- Use native links, buttons, labels, and form controls. Provide visible keyboard focus and usable targets at least 44 px high.
- Give success and failure feedback after operator actions. Respect reduced motion; use only short color transitions and quiet loading placeholders.
- Incident acknowledgement and team messages share one composer at the bottom of the incident activity feed. Acknowledge first; then enable the message field. Keep resolved incident feeds readable and read-only.
- At narrow widths, stack controls and cards without horizontal page scrolling. Keep data tables inside their own horizontal scroll region when needed.

## Avoid

- Glass, gradients, decorative blobs, oversized dashboard cards, or excessive shadows.
- Color-only status, tiny controls, icon-only actions without accessible labels, and layout-shifting hover effects.
- Calling telemetry “live” without refresh behavior or showing stale values as current.
