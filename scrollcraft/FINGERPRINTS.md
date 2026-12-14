# Fingerprints

Every site you build with **scroll-craft** gets one row here, appended after it
ships. The registry exists so your next build can prove it is a different page
rather than a re-skin of one you already made.

This file is **yours**. It starts empty on purpose: the gate is about not
repeating *yourself*, so it has nothing to say until you have built something.

The rules and the gate live in the skill's
`references/uniqueness.md`. Short version:

**A new build must differ from EVERY row below on at least 4 of the 6
dimensions.** Four against each row individually, not four on average across the
table. If a planned build fails, change the plan. Never edit a row to make room
for it.

The six dimensions are: **grammar**, **nav treatment**, **hero device**,
**act-sequence shape**, **close pattern**, **signature move**.

Dimension 6 is free, because a signature move is unique by definition. So the
gate really asks for three more out of the remaining five, and a build that
changes only grammar and world will fail it.

---

## The registry

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|
| salon-desk-welcome | Filmic one-shot (distinct scenes) | Thin fixed bar: wordmark, quiet Sign in link, Book a demo pill; no counters | Layered photo parallax: far plate, real h1 between planes, subject cut-out, blurred near tray; GSAP scrub + pointer depth; own phone layer set | 7 acts / ~11.9vh: pin hero 2.2 → pin kinetic 1.4 → pin peak 2.6 → pin iris+chat 2.0 → pan rail 1.6 → flow quiet ~1 → pin close 1.1 | Pinned night photo that holds; branch-count picker (1–30) feeding a prefilled mailto; footer inside the stage | The double booking that bounces: scraps fly into a live calendar, one is refused at a taken slot and lands at the next free time (real overlap logic) | Photographic warm salon, golden hour to night | 4500 |


---

## What is taken

Add a bullet here whenever a build claims something a later build should avoid
reusing: a grammar, a nav treatment, a close pattern, a signature move, an
act-count-and-length band. The shared columns are what the next build inherits
as a constraint, so writing them down is the whole point.

- **Grammar:** filmic one-shot (salon-desk-welcome).
- **Hero device:** layered photo parallax with the headline between planes and a separate phone layer set.
- **Signature move:** a booking refused at a taken slot that slides to the next free time.
- **Close pattern:** branch-count picker feeding a prefilled mailto, held over a night photo.
- **Band:** 7 acts at ~11.9 viewport-heights.

---

## Appending a row

After shipping, add one line to the table and one bullet to **What is taken** if
the build claimed something new. Fill every column. Say what the build shares
with existing rows.

Rows are append-only. A build that has been superseded stays in the table,
because the space it occupies is still occupied.

---

## Worked example

The skill's author kept a registry of twelve builds across eight page grammars.
If you want to see what a filled-in table looks like, and which shapes tend to
collide, read `EXAMPLES.md` in the scroll-craft repository. Treat it as
illustration only: those rows are somebody else's builds and they do **not**
constrain yours.
