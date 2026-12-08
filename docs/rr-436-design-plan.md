# RR-436 · design plan (written before the build, per the command's "Design method" and frontend-design-guidance.md)

**Subject.** A founder-led recruitment agency in DHA Phase 8, Lahore. **Audience:** employers hiring in Pakistan or remotely, and
job seekers in Pakistan. **Primary job:** an employer requests talent; a job seeker finds a Zesty job or sends a CV.

## Colour (5 named values, from the logo)

| Name | Hex | Role |
|---|---|---|
| Zesty magenta | `#C717A2` | actions (buttons, links), the slash |
| Plum | `#4D0B6F` | headings, the dark bands, the slash's far end |
| Night plum | `#2A0840` | footer and the stat band (the darkest surface) |
| Ink | `#1A1320` | body text (a plum-tinted black taken from the logo, not a neutral #111) |
| Blush | `#FCEFF9` | the one soft tint (service and about surfaces) |

Plus white paper and one muted text grey-plum `#5E5468`. No green, no cream.

## Type

- **Bricolage Grotesque** (Google Fonts, free) for headlines: a grotesque with ink-trap character and a width axis; set tight
  (−0.03em) and heavy (800) so the hero line is the page's voice.
- **Figtree** (Google Fonts, free) for everything else: calm, open, readable at 15–17 px on a phone.
- Scale (≈1.25): 15 · 17 · 21 · 27 · 34 · 44 · 64 px. Body lines held under ~70 characters. Sentence case everywhere; no
  all-caps labels.

## Layout

Left-aligned throughout; the slash is the only diagonal.

```
┌ AlmiWorld bar ─────────────────────────────────────────────────────┐
│ [mark] The Zesty Solutions      Services About … Upload CV [Contact]│
├────────────────────────────────────────────────────────────────────┤
│ Hire Smarter.                       ╱╱  photo, framed by the slash  │
│ Grow Faster.                      ╱╱    (its left edge cut at 45°)  │
│ That's Zesty.                   ╱╱                                  │
│ sub-line · where-we-recruit line                                    │
│ [Find Talent] [Find a Job]                                          │
├──────── night-plum stat band: four statements, slash separators ───┤
│ Services: 2×2, blush surfaces, one corner cut at the slash angle    │
│ Zesty jobs: a list of rows (a job board, not a card grid)           │
│ How it works: two numbered tracks (a real sequence)                 │
│ Category chips (icons)                                              │
│ Live job market                                                     │
│ About: photo cut at the slash angle · heading · three points        │
│ Call to action: plum band, top-left corner cut at the slash angle   │
└ footer: night plum, white logo, contact, LinkedIn only ────────────┘
```

## Principles

1. **One bold device: the logo's double slash at 45°.** In the hero it is two magenta→plum bands cutting diagonally behind the
   photo, and the photo's left edge follows the same line. Elsewhere it returns only quietly: a 45° corner cut on the service
   surfaces, the about photo and the call-to-action band, and a small double-slash between the stat statements.
2. **One orchestrated moment.** On page load the two slash bands sweep in along their own diagonal, then the headline lines
   rise in turn. Nothing else moves by itself: no section fade-ins, no hover lift on cards, no counters. Feedback to the user's
   own actions (menu opening, "Copied") is kept. Under prefers-reduced-motion the page simply appears.
3. **Calm everywhere else.** Flat surfaces, no drop shadows on content blocks, radius by hierarchy (buttons 10 px, chips round,
   content surfaces square with the one cut corner), no gradient washes, no eyebrow labels, no "→" on buttons, no one-word colour
   accents in headlines, no "A · B" meta strings in the job rows.

## Review against the brief (what I changed and why)

- My first pass (built before the owner's design update at 22:54) was the generic kit: Plus Jakarta Sans, identical rounded
  cards with the same shadow and hover lift, uppercase eyebrows, a gradient "That's Zesty." word, "→" on buttons, fade-in on
  every section and counters. All of it is replaced by the plan above.
- The stat strip could easily become "big number + small label" (a listed tell). It is set instead as four short statements on
  one dark band, in the headline face at one size, divided by the slash mark.
- Cards in a grid for jobs would repeat the services' shape; jobs are rows, because a job list is read top to bottom and
  compared line by line.
