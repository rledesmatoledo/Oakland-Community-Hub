# UI design — "D: Oakland, professional"

The visual direction for Oakland Hub. Calm, civic, readable. Content comes first; color is used sparingly and always means something.

## Colors

| Token | Hex | Use |
| --- | --- | --- |
| `canvas` | `#FBFAF7` | Page background (warm off-white) |
| `surface` | `#FFFFFF` | Cards and other tappable containers |
| `ink` | `#14161A` | Primary text |
| `muted` | `#5B616B` | Meta text, secondary labels |
| `line` | `#E6E3DC` | Card borders, dividers |
| `line-soft` | `#EFECE6` | Lighter dividers inside lists |
| `field-border` | `#D5D1C8` | Input and textarea borders |
| `brand` | `#184A45` | Deep blue-green: logo, active nav, links |
| `accent` | `#F2A93B` | Amber: primary actions only (see rules) |
| `accent-ink` | `#8A5300` | Text/icons that need to read as amber on light backgrounds |
| `danger` | `#B42318` | Errors, destructive actions |

### Category dots

| Category | Token | Hex |
| --- | --- | --- |
| Safety | `cat-safety` | `#C2410C` |
| Happening | `cat-happening` | `#2C5DA8` |
| Neighbors | `cat-neighbors` | `#184A45` (same as `brand`) |
| Help | `cat-help` | `#7A5A9E` |

## Typography

- **Headlines:** Schibsted Grotesk, weight 700 or 800, slight negative letter-spacing (about `-0.01em` to `-0.02em`). Tailwind: `font-display`.
- **Body:** Public Sans, weights 400–700. Tailwind: `font-body`.
- Body text is **16px minimum**.
- Meta text (timestamps, counts, bylines) is **14px** in `muted`.

## Rules

- **Amber is reserved.** Use `accent` only for primary actions (+ Post, Send) and the active filter underline (3px). Nothing else is amber.
- **Active nav tab** = `brand` color for text and icon. No background pill.
- **Separate content with spacing and 1px dividers**, not boxes. Exception: info cards (see Patterns).
- **Containers** (`surface` background, 1px `line` border, 12px radius, **no shadows**) are for tappable units (post cards, quick-call buttons) and for info cards (see Patterns).
- **Buttons and inputs** use a 10px radius (`rounded-[10px]`). No pill-shaped buttons, except filter chips (see Patterns).
- **Form fields** get a visible label above the input: 14px, `ink`, medium weight.
- **Category tags** = small 8px colored dot + plain label. No pills.
- **Tap targets** are at least 44px.
- **Never:** gradients, glow, emoji, serif fonts, small-caps labels. (Uppercase day headings are allowed; see Patterns.)

## Logo

A simple oak tree mark in `brand`:
- canopy: three overlapping circles
- a trunk
- a base line

Beside it, the wordmark "Oakland Hub" in Schibsted Grotesk 700.

## Screens

- Feed
- Post detail
- Compose
- Safety
- Help
- Me

### Bottom nav

Four tabs, each icon + label: **Feed, Safety, Help, Me**. Active tab follows the nav rule above.

## Patterns

### Letter avatars

`Avatar.js`. A circle with the first letter of the username, uppercase, white, bold.

- **Color** is picked from the username by a simple hash, so a person always gets the same color. The 8 colors each pass WCAG AA (4.5:1 or more) with white text: teal `#0F766E`, orange `#C2410C`, purple `#7A5A9E`, amber `#8A5300`, blue `#2C5DA8`, rose `#BE123C`, green `#3E6F61`, brand `#184A45`.
- **Anonymous** = gray `#9A968E` circle with a white person icon.
- **Sizes:** 30px feed card, 34px post detail, 26px comment, 52px Me profile card.
- `aria-hidden`: the name is always shown next to it.
- Built only from names the database views return (`author_name`, never `user_id`). No photo uploads.

### Info cards

A container around content that is read, not tapped: the Me profile card and the Safety trend card. Same look as other containers (`surface`, 1px `line` border, 12px radius, no shadow). Use them sparingly: one per screen, for a summary at the top. Lists still use dividers.

### Filter chips

Horizontally scrollable pills for filters (Safety).

- The visible chip is **36px** tall (`h-9`), fully rounded, 14px medium text.
- The button around it is at least **44px** tall (`min-h-11`), so the tap target still meets the rule.
- **Active:** `ink` fill, white text. **Inactive:** `surface` fill, 1px `line` border, `ink` text.
- The row scrolls sideways with no scrollbar and runs to the screen edges (`-mx-4 px-4`).
- Use `aria-pressed` on each chip.
- Other filter rows (Feed, News, Events, Mod) keep the text tabs with the amber underline.

### Day headings

Group a time-ordered list by Oakland calendar day (Safety incidents).

- 14px, semibold, uppercase, slight letter-spacing (`tracking-wide`), `muted`.
- Labels: "Today" / "Hoy", "Yesterday" / "Ayer", then a short date ("Dec 15" / "15 dic"), uppercased by CSS.
- Rows under Today show relative time ("3h"); older days show clock time ("9:40 PM").

### Change pill

A small, fully rounded label beside a number showing change vs the last period: ↓ in `brand` on a light brand background if lower, ↑ in `danger` on a light red background if higher, "Same" in `muted` if equal. It is a label, not a button.
