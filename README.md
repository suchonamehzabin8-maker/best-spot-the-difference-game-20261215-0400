# Double Take Atelier — Spot the Difference

[![make.fun competition](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)](https://make.fun/c/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![make.fun rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/suchonamehzabin8-maker/best-spot-the-difference-game-20261215-0400/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)](https://make.fun/c/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![make.fun reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/suchonamehzabin8-maker/best-spot-the-difference-game-20261215-0400/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)](https://make.fun/c/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

![Double Take Atelier — Dawn Harbour, three differences ringed, five still hiding](screenshots/1-cover.jpg)

Welcome to the twin-picture atelier. Six hand-painted scenes hang on the wall in
pairs — Picture A and Picture B, near-identical twins. Somewhere between the
two, a mischievous hand has quietly changed 8–10 details: a sail changes
colour, a cat vanishes from its crate, a pier sign renumbers itself, an
octopus acquires a top hat. Your job is to spot every single one before the
clock runs out.

## How to play

- **Click or tap** a difference in *either* picture — a pink ring and a green
  tick appear on both twins, and the big counter up top ticks down
  (`FOUND 3 / 8 · 5 LEFT`).
- **Hover** over a picture to raise a magnifying glass for close inspection.
- Chain finds without a mistake to build a **streak** — each step is worth
  more points, and the chime climbs with you.
- A **wrong click** shakes the picture, costs 25 points and **5 seconds**,
  and resets your streak. Choose carefully!
- Stuck? Spend one of your **3 hints** (button or `H`) — a dashed golden
  circle pulses around a hiding difference, for 50 points.
- Beat the timer to earn a time bonus and up to **★★★** per picture; stars
  and progress are saved between visits.
- Keys: `H` hint · `P` pause · `R` restart · `M` picture menu ·
  `Enter`/`Space` start and advance.

## The six twin pictures

1. **Dawn Harbour** — 8 differences, 2:30. A gentle warm-up among sailboats,
   a lighthouse and one very smug pier cat.
2. **Lantern Night Market** — 9 differences, 2:20. String lights, noodle
   stalls and a moon that will not sit still.
3. **The Glasshouse** — 9 differences, 2:15. Ferns, a butterfly, a snail and
   a watering can with ideas above its station.
4. **Snowy Cabin Village** — 8 differences, 2:05. Aurora skies, a reindeer
   and a snowman with a questionable scarf.
5. **The Great Aquarium** — 10 differences, 1:55. A top-hatted octopus, a
   spotless turtle and a treasure chest that shuts itself.
6. **Festival Street** — 10 differences, 1:45. Bunting, a juggler, a ferris
   wheel and a dog in a bandana. The grand finale.

Differences come in every flavour: colour swaps, missing and extra objects,
renumbered signs, flipped arrows, moving clock hands, shrinking suns and
things that turn around when you are not looking. Later pictures hide more
differences in less time.

## Tech notes

- One static site in `game/` — `index.html` plus a single canvas script
  (`game/src/main.js`). No build step, no libraries, no images, no network:
  every scene is drawn procedurally from the same code for both twins (the
  right-hand twin just flips a handful of details), and every sound — find
  chimes, wrong buzzes, hint sparkles, the win fanfare — is synthesized with
  WebAudio.
- Deterministic screenshot staging lives at `?shot=cover|title|play2|win&seed=7`
  (see `shots.json`); `?shot=scene1`…`scene6` and `?shot=levels` stage the
  other screens.
- Play locally: `node serve.ts`, then open the printed localhost address.
- Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` via the vendored make.fun library.
