# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Installed as a PWA on phones and as a Tauri desktop app on macOS; both wrap the same web UI. Primary device: phone.)

## Users

Mixed audience, both first-class:
- **Casual posters**: people sharing personal moments (trips, birthdays, anniversaries, friends, childhood photos) as an Instagram carousel or TikTok photo post. Often first-time editors; they want a good-looking result fast, usually starting from a template, on their phone.
- **Sellers and small businesses (UMKM)**: people promoting products (shoes, clothes, food, action figures) and doing marketing posts. They come back often, know what they want, and need precise control (exact placement, filters, crop, many slides, video).

## Product Purpose

yrll makes seamless multi-slide posts: one wide canvas split into 1–35 slides, so a photo, text, or video can cross slide borders and the post reads as one continuous picture when swiped. Success = a user goes from "I have photos" to "the slides are on Instagram/TikTok" without confusion.

## Positioning

Personal, local-first alternative to SCRL: no account, no server, data stays on the device (IndexedDB). Templates with illustrated placeholder slots tell the user what photo to put where.

## Operating Context

- Phone in hand, often right after an event, photos already in the gallery. Short sessions.
- Output goes to the Instagram/TikTok app via the share sheet or downloaded files (JPG per slide, MP4 for slides with video).
- Desktop app used for longer editing sessions and backups.

## Capabilities and Constraints

Every existing feature must stay (user requirement for the redesign):
- Projects: list, open, create empty, create from template, delete, backup (.yrll), import backup. Autosave.
- 116 templates in 17 categories (Dasar, Jalan-jalan, Kuliner, Jualan makanan, Jualan sepatu, Jualan baju, Promosi produk, Action figure, Masa kecil, Ulang tahun, Anniversary, Bareng teman, Review film, Marketing, Wisuda, Hewan peliharaan, Olahraga); some templates have 10–31 slides.
- Canvas: aspect 1:1 / 4:5 / 3:4 / 9:16, 1–35 slides (Instagram max 20 warning), background colour, slide seam guides, duplicate/delete slide, snap to slide edges/centres.
- Layers: photo/video (fill template slot, replace, mute, zoom/pan in frame, filters with 6 presets + sliders), text (font, size, colour, bold/italic, align), shape (rect/ellipse), emoji stickers, transparent PNG cut-outs. Order up/down, delete. Undo/redo (⌘Z / ⇧⌘Z).
- Export: per-slide JPG/MP4, share sheet when available, download all, desktop saves to a chosen folder.
- UI language: Indonesian, casual ("kamu").
- Tech: React + react-konva canvas; Konva draws the canvas, the rest is HTML/CSS.

## Brand Commitments

- Name: yrll. Logo exists (three slides forming one smiling face; `public/favicon.svg`) — the user did not mark logo or pink colour as binding for the redesign.

## Evidence on Hand

- Template thumbnails and scene illustrations are generated in code (`src/scenes.ts`, `src/templatePacks.ts`). No user testimonials, no real user photos, no metrics — do not fabricate any.

## Product Principles

1. Template first, blank canvas second: the fastest path to a good post starts from a template.
2. The seam is the product: always show where slides split, because that is what makes the post seamless.
3. One obvious next step at every moment (pick → fill → adjust → export).
4. Beginners see the simple tools; pros reach the precise ones without a hunt (progressive disclosure, not hidden features).
5. Local and private: nothing leaves the device until the user shares it.

## Accessibility & Inclusion

Touch-first: targets at least 44 px, one-handed reach on phones, labels in plain Indonesian next to icons (no icon-only mystery buttons), keyboard shortcuts on desktop.
