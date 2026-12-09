# Brand Guidelines — Antic Curtain

## Identity

**Brand:** Antic Curtain (پرده آنتیک)
**Product:** Curtain catalog & accessories store (curtains, rollers, zebras, romans, panels, shades, accessories)
**Style:** Minimalism & Swiss Style (International Typographic Style)
**Tone:** Formal, concise, architectural — no cheap sales slogans
**Locale:** Persian (fa_IR), RTL layout
**Markets:** Web (Next.js 16 App Router, React 19), backed by Express + Prisma API

## Visual Direction

OLED Dark Mode + Brand Gold. Deep black (#000000) surfaces with high-contrast white text, punctuated by a single
luxury gold accent (#A16207) for buttons, links, active states, and focus rings. Clean geometry, generous dark space,
high contrast, a strict grid, and a neutral sans-serif type system. Color is used sparingly — gold never overwhelms
content.

### Mode support
- Dark mode (OLED): pure black background, light foreground, gold accents
- Light mode removed — dark mode is the only theme
- Contrast ≥4.5:1 text and visible keyboard focus rings

## Design Tokens (Source of Truth)

Tokens live in `src/app/globals.css` (CSS variables) and `src/styles/design-system.css` (component-scale tokens).
The brand is **OLED Dark Mode only** — light mode has been removed. The table below maps each semantic role to its
OLED dark value (the single theme applied site-wide).

| Role | HSL | Hex | Usage |
|------|-----|-----|-------|
| `--background` | 0 0% 0% | #000000 | Page / sheet surface (pure OLED black) |
| `--foreground` | 0 0% 100% | #FFFFFF | Primary text |
| `--card` | 0 0% 7% | #121212 | Card / panel surface |
| `--card-foreground` | 0 0% 100% | #FFFFFF | Card text |
| `--popover` | 0 0% 7% | #121212 | Popover / dropdown surface |
| `--popover-foreground` | 0 0% 100% | #FFFFFF | Popover text |
| `--primary` | 35 92% 33% | #A16207 | Brand gold — buttons, links, active states |
| `--primary-foreground` | 0 0% 100% | #FFFFFF | Text on gold |
| `--secondary` | 0 0% 12% | #1F1F1F | Secondary surfaces |
| `--secondary-foreground` | 0 0% 100% | #FFFFFF | Text on secondary |
| `--muted` | 0 0% 10% | #1A1A1A | Muted backgrounds |
| `--muted-foreground` | 0 0% 55% | #8C8C8C | Secondary / de-emphasized text |
| `--accent` | 35 92% 33% | #A16207 | CTA accent, selection highlight |
| `--accent-foreground` | 0 0% 0% | #000000 | Text on accent |
| `--destructive` | 0 84% 49% | #DC2626 | Destructive actions |
| `--destructive-foreground` | 0 0% 100% | #FFFFFF | Text on destructive |
| `--border` | 0 0% 15% | #262626 | Borders, dividers, inputs |
| `--input` | 0 0% 15% | #262626 | Input borders |
| `--ring` | 35 92% 33% | #A16207 | Keyboard focus ring |
| `--radius` | 0.375rem | — | Component corner radius |

Gold tone variants:
- `--gold`: 35 92% 33% (#A16207) — brand gold
- `--gold-light`: 40 70% 55% — lighter gold accent
- `--gold-dark`: 30 80% 20% — deeper gold
- `--bone`: 0 0% 98% (#FAFAFA) — near-white highlight

## Typography

- **Body:** Vazirmatn (Persian/Arabic + Latin), loaded via `next/font/google`, variable `--font-vazirmatn`
- **Local fallbacks:** Yekan Bakh (body), Peyda (heading), Kalameh (display) in `public/fonts/`
- **Tracking:** tight (-0.02em) for display/headings, wide (0.1em) for eyebrow/labels
- **Leading:** 1.15 display, 1.6 body
- **Scale:** xs 0.75rem → 4xl 2.25rem (see `tailwind.config.cjs`)
- **No emojis as structural icons:** use Lucide SVG icons exclusively

## Component Specifications

| Property | Default | Hover | Active / Focus | Disabled |
|----------|---------|-------|----------------|----------|
| Button bg | primary | primary/90 | ring (primary) | opacity-50, no pointer |
| Button text | primary-foreground | primary-foreground | — | opacity-50 |
| Card bg | card | — | — | — |
| Card border | border | primary/40 | — | — |
| Input border | border | — | ring (primary) | opacity-50 |
| Focus ring | — | — | 2px solid ring, offset 2px | — |

- Transitions: 150–250ms, `cubic-bezier(0.22, 1, 0.36, 1)`
- Shadows: soft neutral (`--ds-shadow-soft`), subtle accent on interactive hover (`--ds-shadow-accent`)
- All interactive elements show a pressed/lifted state without shifting layout bounds

## Color Rules

- OLED pure black (#000000) background; brand gold (#A16207) as the single accent/primary color
- Gold/warm-brown tones are the brand accent — no competing brand colors
- Gradients use gold tones sparingly
- Text on colored surfaces must meet 4.5:1 contrast (7:1 for AAA where the product targets it)
- `::selection` uses accent color with accent-foreground text
- Light mode removed — dark mode is the only theme

## Layout & Spacing

- Container max-width: 80rem, centered
- Section padding: clamp(3.5rem, 8vw, 6.5rem)
- Spacing scale: 0.25rem → 6rem (`--space-1` … `--space-24`)
- Gutter: clamp(1.25rem, 4vw, 2.5rem)
- Mobile-first, verified at 375px / 768px / 1024px / 1440px
- RTL: `direction: rtl`, `text-align: right` on body; logical properties (`padding-inline`, `margin-inline`) preferred

## Motion

- Reduced motion (`prefers-reduced-motion`) disables all animations and transitions
- Page enter / nav progress: 250–320ms ease
- Hover lift: translateY(-1px to -2px), 200–300ms

## Asset Organization

- Fonts: `public/fonts/{yekan-bakh,kalameh,peyda}/`
- Brand mark: `public/brand/mark.svg` (default logo)
- OG image: `public/og-image.jpg` (1200×630)
- Favicon: `public/favicon.svg`, apple touch: `public/apple-touch-icon.png`

## Approval Checklist

- [ ] No emojis used as icons (SVG/Lucide only)
- [ ] All colors reference theme tokens, no hard-coded brand hex in UI chrome
- [ ] Contrast ≥4.5:1 in both light and dark mode
- [ ] Focus rings visible (2px ring color) for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive breakpoints verified
- [ ] RTL layout verified (direction, text alignment, logical properties)
- [ ] Disabled states visually clear and non-interactive

## Sync

Brand source of truth: `docs/brand-guidelines.md` → design tokens: `src/app/globals.css`, `src/styles/design-system.css`. After editing this file, verify token consistency across components and re-run `bun run typecheck`, `bun run lint`, and `bun run build`.
