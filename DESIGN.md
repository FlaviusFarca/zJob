---
name: zJob
description: Crisp, low-bureaucracy Romanian hiring platform pairing cool slate-tinted surfaces with emerald clarity and structured typography.
colors:
  emerald-signal: "#34D399"
  emerald-action: "#059669"
  emerald-deep: "#047857"
  emerald-tint: "#ecfdf5"
  midnight-navy: "#0D1B2A"
  slate-ink: "#0f172a"
  slate-body: "#1e293b"
  slate-secondary: "#475569"
  slate-muted: "#64748b"
  cool-canvas: "#f4f7fa"
  cool-surface-alt: "#eaf0f5"
  pure-surface: "#ffffff"
  hairline-border: "#e2e8f0"
  input-surface: "#f8fafc"
  crimson-error: "#ef4444"
  amber-warn: "#b45309"
typography:
  display:
    fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif"
    fontSize: "clamp(34px, 4.6vw, 54px)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.005em"
  headline:
    fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Sora', 'DM Sans', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  label:
    fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "0.07em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "72px"
components:
  button-primary:
    backgroundColor: "{colors.emerald-action}"
    textColor: "{colors.pure-surface}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.emerald-deep}"
  button-secondary:
    backgroundColor: "{colors.pure-surface}"
    textColor: "{colors.slate-body}"
    rounded: "{rounded.sm}"
    padding: "10px 18px"
  card:
    backgroundColor: "{colors.pure-surface}"
    textColor: "{colors.slate-body}"
    rounded: "{rounded.md}"
    padding: "20px"
  input:
    backgroundColor: "{colors.input-surface}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
  chip:
    backgroundColor: "{colors.input-surface}"
    textColor: "{colors.slate-body}"
    rounded: "{rounded.sm}"
    padding: "3px 9px"
---

# Design System: zJob

## Overview

**Creative North Star: "The Clear Desk"**

zJob is designed as a crisp, low-bureaucracy workspace where every action—whether building a digital CV, scanning job requirements, or triaging applicants—is obvious at a glance. The visual language pairs cool, slate-tinted surfaces with high-contrast ink and decisive emerald accents, creating calm breathing room around dense hiring data without feeling sterile.

Components feel tactile and confident: gently rounded corners, crisp `1px` borders, and clear emerald primary actions guide the eye naturally through multi-step workflows. Surfaces stay flat by default so content leads, reserving subtle ambient shadows for elevated cards, search bars, and modals.

**Key Characteristics:**
- Cool slate-tinted canvas (`#f4f7fa`) paired with pure white cards and `1px` hairline borders.
- Emerald green (`#059669` / `#34D399`) reserved for primary actions, active states, and verified/positive signals.
- Clean geometric sans-serif typography (`DM Sans` and `Sora`) with tight display tracking and generous body line-height.
- Tactile, rounded geometry (`8px–16px` radii) with pill badges (`9999px`) for status indicators.

## Colors

The palette anchors on cool slate neutrals for readability, deep midnight navy for brand authority, and emerald green for primary actions and positive hiring signals.

### Primary
- **Emerald Action** (`#059669`): Primary buttons, active eyebrows, and high-contrast interactive links on light surfaces.
- **Emerald Signal** (`#34D399`): Accent highlights, active nav underlines, spinner/focus accents, and dark-surface highlights.
- **Emerald Deep** (`#047857`): Hover state for primary emerald buttons and high-contrast success text.
- **Emerald Tint** (`#ecfdf5`): Soft background tint for accepted status badges, verified highlights, and positive callouts.

### Neutral
- **Midnight Navy** (`#0D1B2A`): Brand dark surface, auth split-panel background, and high-emphasis dark headings.
- **Slate Ink** (`#0f172a`): Primary page titles and high-contrast headings.
- **Slate Body** (`#1e293b`): Standard body copy and interactive control labels.
- **Slate Secondary** (`#475569`): Supporting descriptions, subtitles, and secondary metadata.
- **Slate Muted** (`#64748b`): Captions, timestamps, and icon defaults.
- **Cool Canvas** (`#f4f7fa`): Global application background.
- **Pure Surface** (`#ffffff`): Elevated cards, search bars, modals, and form containers.
- **Input Surface** (`#f8fafc`): Resting input fields and metadata chips.
- **Hairline Border** (`#e2e8f0`): Structural `1px` dividers, card borders, and chip outlines.

### Semantic
- **Crimson Error** (`#ef4444`): Validation errors and destructive action states (paired with `#fef2f2` background).
- **Amber Warn** (`#b45309`): Interview/pending warnings (paired with `#fffbeb` background).

### Named Rules
**The Emerald Signal Rule.** Reserve `#059669` and `#34D399` for primary CTAs, active navigation indicators, and verified/positive status. Never use emerald for decorative backgrounds or competing secondary buttons.

## Typography

**Display Font:** `'DM Sans', 'Inter', system-ui, sans-serif`
**Body Font:** `'DM Sans', 'Inter', system-ui, sans-serif`
**Accent / Title Font:** `'Sora', 'DM Sans', system-ui, sans-serif`

**Character:** Geometric, legible, and approachable—`DM Sans` handles both commanding hero headlines and dense application tables cleanly, while `Sora` adds subtle personality to section titles and brand marks.

### Hierarchy
- **Display** (`700`, `clamp(34px, 4.6vw, 54px)`, `1.12`): Hero headlines on public landing pages; balanced wrapping (`max-width: 18ch`).
- **Headline** (`700`, `1.625rem`, `1.25`): Portal and dashboard page titles (`letter-spacing: -0.02em`).
- **Title** (`600`, `1.125rem`, `1.35`): Card headers, modal titles, and section headings.
- **Body** (`400`, `15px`, `1.65`): Descriptions, job details, and form copy (`max-width: 52ch–65ch` for long-form).
- **Label** (`700`, `0.72rem`, `1.35`, uppercase, `0.07em` tracking): Eyebrows, table headers, and compact status badges.

### Named Rules
**The Bilingual Fit Rule.** All typographic containers must accommodate both Romanian (with diacritics `ă, â, î, ș, ț`) and English copy without clipping or awkward wrapping.

## Layout

Pages use centered max-width containers (`1200px` for public home, `1120px–1240px` for employer/candidate dashboards) with `24px–32px` horizontal padding and generous `56px–72px` vertical section rhythm on public surfaces. Multi-column grids (`1.2fr / 0.8fr` hero split, responsive card grids) collapse cleanly to single-column stacks on smaller viewports.

## Elevation & Depth

Surfaces are **flat-by-default** with crisp `1px solid #e2e8f0` borders. Subtle ambient shadows appear only to lift interactive search bars, floating cards, and modals above the `#f4f7fa` canvas.

### Shadow Vocabulary
- **Subtle Rest** (`box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06)`): Lightweight lift for interactive cards and dropdowns.
- **Elevated Card** (`box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08)`): Search containers, popovers, and active panels.
- **Modal / Overlay** (`box-shadow: 0 8px 32px rgba(0, 0, 0, 0.10)`): Dialogs and floating drawers.
- **Accent Glow** (`box-shadow: 0 8px 24px rgba(52, 211, 153, 0.28)`): Hover/emphasis lift on primary emerald CTAs.

### Named Rules
**The Flat-By-Default Rule.** Rest on `#f4f7fa` with `1px` `#e2e8f0` borders; apply shadows only when an element floats or responds to hover/focus.

## Shapes

The system uses a consistent, friendly rounded-rectangle geometry: `8px` (`--radius-sm`) for buttons, inputs, and small avatars; `12px` (`--radius-md`) for cards and search bars; `16px–20px` (`--radius-lg` / `--radius-xl`) for feature panels and modals; and `9999px` (`--radius-full`) for status pills.

## Components

### Buttons
- **Shape:** Gently rounded (`8px` radius).
- **Primary:** Solid `#059669` background, `#ffffff` text, `10px 20px` padding, `600` weight.
- **Hover / Focus:** Shifts to `#047857` with `200ms cubic-bezier(0.4, 0, 0.2, 1)` transition and `2px` emerald focus ring.
- **Secondary / Outline:** `#ffffff` background, `1px solid #e2e8f0` border, `#1e293b` text.

### Chips
- **Style:** `#f8fafc` background, `1px solid #e2e8f0` border, `#334155` text, `6px` radius, `3px 9px` padding, `0.8rem` `500` weight.
- **State:** Compact variants (`3px 8px`, `0.76rem`) for dense job cards; icons inherit `#64748b`.

### Cards / Containers
- **Corner Style:** `12px` radius (`--radius-md`).
- **Background:** `#ffffff` (or translucent `rgba(255, 255, 255, 0.82)` on auth surfaces).
- **Border:** `1px solid #e2e8f0`.
- **Internal Padding:** `20px–24px`.

### Inputs / Fields
- **Style:** `#f8fafc` background, `1px solid #e2e8f0` border, `8px` radius, `10px 14px` padding.
- **Focus:** Shifts background to `#ffffff` with `2px` emerald focus outline (`#059669`).

### Navigation
- **Style:** Top bar (`dash-topbar`) with `zJob` brand mark, role-aware links (`500` weight resting, `700` weight + `2px solid #34D399` bottom border when active), language switcher, and notifications dropdown.

### Status Badges (Signature Component)
- **Style:** Pill-shaped (`999px` radius), `3px 10px` padding, `0.76rem` `600` weight, leading `6px` circular dot, and semantic tinted backgrounds (`submitted` blue, `viewed` indigo, `interview` amber, `accepted` emerald, `rejected` crimson, `expired` slate).

## Do's and Don'ts

### Do:
- **Do** use `#059669` for primary actions and reserve `#34D399` for accents and active indicators.
- **Do** pair `#ffffff` cards with `1px solid #e2e8f0` borders on the `#f4f7fa` canvas.
- **Do** keep `8px` radius on interactive controls (buttons, inputs) and `12px` on container cards.
- **Do** include `:focus-visible` emerald outlines on all interactive controls.

### Don't:
- **Don't** stack heavy drop shadows on resting cards; keep surfaces flat-by-default.
- **Don't** hardcode English-only widths or truncate Romanian diacritics.
- **Don't** introduce unapproved accent hues outside the emerald/slate/semantic palette.
