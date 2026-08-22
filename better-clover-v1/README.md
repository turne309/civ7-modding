# Better Clover

A custom Civilization VII map script. One large circular island sits at the
centre of the world. Around it, at a fixed radius, sit six more islands
arranged in a ring 60 degrees apart. All six ring islands are stamped from
the exact same tile template - never rotated or resampled, only translated -
so they come out identical in size and shape. Every island, the centre
included, is separated from every other island by open ocean; nothing
touches.

Built for exactly 6 players on **Huge**. The geometry self-scales to
whatever grid actually loads (see `fitGeometry()` in the map script), so it
degrades gracefully rather than overlapping on a smaller map size - but Huge
is the intended, tuned target.

The centre island is tagged as Distant Lands for all six players at once, so
treasure resources spawn there and nowhere else, with an equal claim for
everyone (the same trick used by the Six-Leaf Clover map this one is
adapted from).

## Structure

```
better-clover/
├── better-clover.modinfo       # mod entry point
├── config/config.xml           # registers the map in the frontend Maps table
├── text/en_us/BetterCloverMapText.xml  # Name/Description shown in the dropdown
├── maps/
│   ├── better-clover-map.ts    # source of truth - edit this
│   ├── better-clover-map.js    # compiled output the mod actually ships
│   ├── civ7-runtime.d.ts       # ambient types for the engine's own globals
│   └── tsconfig.json           # type-checks the map script in isolation
├── build-map.ts                 # type-stripping compile: .ts -> shipped .js
└── tools/preview.py             # offline geometry preview/audit (dev only)
```

`config/config.xml` is what makes this show up as a selectable **Map Type**
in Advanced Options (alongside Continents Plus, Fractal, etc.) rather than
just being an importable script. Its `<Maps>` row and the `File`
attribute's `{better-clover-map}...` path prefix are confirmed against the
real registration the base game uses for its own stock maps
(`Base/modules/base-standard/config/config.xml`).

## Editing the map

The map script is authored in TypeScript (`maps/better-clover-map.ts`), per
this project's TypeScript-only policy - the `.js` in `maps/` is a build
output, not something to hand-edit.

After changing the source:

```
npx tsc -p maps/tsconfig.json --noEmit   # type-check
npx tsx build-map.ts                     # compile to maps/better-clover-map.js
```

`build-map.ts` uses esbuild in single-file transform mode: it strips types
only, it does not bundle or resolve imports. That matters because the map
script imports the engine's own modules by absolute in-game path (e.g.
`/base-standard/maps/map-globals.js`) - those specifiers must reach the
compiled `.js` byte-for-byte, unresolved, for the game to load them itself.

## Verifying the geometry offline

`tools/preview.py` ports the same noise/geometry functions as the map script
and renders a preview image plus a text audit (piece sizes, congruency of
the six ring islands, landmass connectivity, isolation clearance). It needs
`numpy` and `matplotlib`:

```
pip install numpy matplotlib
python tools/preview.py
```

## Installing to test

Copy this entire `better-clover` folder (the one containing
`better-clover.modinfo`) into:

```
C:\Users\Jaydo\AppData\Local\Firaxis Games\Sid Meier's Civilization VII\Mods
```

No packaging or zipping needed.
