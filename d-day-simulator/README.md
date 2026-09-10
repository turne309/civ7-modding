# D-Day Simulator

A custom Civilization VII map script. The map is a fixed east/west split, not
a symmetric layout:

- **West half - the defender. Zero resources.** One single mainland, running
  edge-to-edge from the top of the map to the bottom - no ocean gap at the
  poles. Its entire west coastline is mountain terrain for the full height,
  blocking any approach from that side. The interior is mostly flat and
  hilly land (grassland/plains) - plenty of room for towns. A short run
  inland of the beach, a spaced-out line of hill ridges (each an occasional
  mountain accent) forms defensible high ground, open toward the beach, so
  defenders on the rim get a real combat bonus over anyone pushing off the
  sand - see "Cliffs" below for why hills, not literal cliff tiles. Its east
  coast is a long strip of flat, sand-coloured land (desert biome, low
  rainfall - the closest thing Civ VII's biome system has to "beach"),
  facing the channel. No resources spawn anywhere on the mainland - the
  engine's own resource pass is global, so this script strips whatever it
  places there afterward.
- **The channel.** Besides the two attacker islands, a handful of tiny
  (1-3 tile) stepping-stone islets are scattered through the open water off
  the mainland's coast (also resource-free).
- **East half - the attackers. Every tile: +5 to six yields.** Two very
  large islands, north and south, each flush against the map's top or
  bottom edge and growing inward toward the middle - with a gap where they
  meet so they never touch - and kept clear of the map's east edge by open
  ocean (see "Map size" for exact numbers). Their coastlines use a much
  lower noise wobble than the mainland's (`islandCoastNoise`, not
  `coastNoise`) so they read as clean rectangles rather than organic blobs -
  turned down after the first version cut deep bays/necks into them. Every
  island tile is forced to
  `BIOME_TROPICAL` and gets a flat +5 Gold/Science/Culture/Happiness/Food/
  Influence via a database Modifier (`config/game-effects.xml`) gated on
  that biome - see "Resources & yields" below. On top of that: mostly
  flat/hilly terrain, several carved rivers on top of the engine's own river
  pass, and a heavy named-resource quota across every yield.

### Cliffs

Civ VII's map-script API only exposes `GameplayMap.isCliffCrossing()` as a
*read* - there's no exposed way for a script to force a specific hex edge
into a true engine "Cliff" tile. Cliffs are an automatic byproduct of the
native elevation/coastline generation, not something `TerrainBuilder`
lets you place directly (confirmed against the real 1.4.2 game files:
`base-standard/maps/map-utilities.js` and
`elevation-terrain-generator.js` both only ever *query* it). The practical
substitute used here - hills, with an occasional mountain accent, in a
defensible "[" formation open toward the beach - gives the same real
gameplay effect (a defence bonus for whoever holds the high ground) without
depending on an API that doesn't exist for map scripts.

Built for 1 defending player vs up to 2 attacking players - exactly one per
island, never shared. Any additional player beyond that spawns on the
defending side instead, splitting the mainland's town zone with player 0
rather than crowding onto an island.

## Resources & yields

- **Mainland + channel islets: zero resources, always.** `generateResources()`
  is a global engine pass with no per-region opt-out, so `generateMap()` runs
  it, then immediately clears every resource it placed on the defender's
  tiles and every islet's tiles (both tagged `LANDMASS_REGION_WEST`).
- **Attacker islands: named resources *and* a flat yield bonus.** Beyond the
  usual heavy `islandResourceQuota` (actual Wheat/Iron/Gold/etc.-style
  resources), every single island tile also carries a database Modifier
  granting +5 Gold/Science/Culture/Happiness/Food/Influence
  (`config/game-effects.xml`).
- **Why biome is the targeting mechanism:** Civ VII's Modifier system has no
  Requirement type for "this plot is on landmass/continent X" in the shipped
  game data (checked - `REQUIREMENT_PLOT_*` only covers things like
  adjacency, terrain, biome, district class, ownership). What *is* real and
  verified (`base-standard/data/terrain-gameeffects.xml`, e.g. Barrier Reef)
  is `REQUIREMENT_PLOT_BIOME_TYPE_MATCHES`. So `generateEdgeIsland` forces
  every attacker-island tile - and only those tiles - to `BIOME_TROPICAL`;
  the mainland, beach, mountain wall, and channel islets never produce that
  biome (see the `ISLAND_BIOME` comment in the map script). The Modifier
  then just matches on that biome, which is 100% precise for "every attacker
  island tile, nowhere else" - at the cost of the islands losing their
  biome-noise variety (they're uniformly tropical now, instead of a mix of
  tundra/plains/grassland/desert/tropical).
- **A yield bonus still needs a city to realize it**, same as every other
  yield source in Civ VII (resources included) - `EFFECT_PLOT_ADJUST_YIELD`
  via `COLLECTION_CITY_PLOT_YIELDS` only ever applies to a city's own plots.
  There's no "every plot on the map, claimed or not" collection in this
  engine. For a small island an attacker starts on, that's the whole island
  fairly quickly.

## Map size

No map size is required - `computeLayout()` scales every zone boundary to
whatever grid actually loads, the same way `better-clover-map.ts` does. A
few tile-count margins (`wallWidth`, `islandMinMargin`, `polarRows`) stay
fixed regardless of grid size, but since each island now spans a full
north/south half of the map's height and most of its width (rather than one
quadrant), even small sizes hold up far better than the original 2x2 layout
did. Approximate island size per Civ VII's real grid dimensions
(`base-standard/data/maps.xml`), at the current `CFG` tuning:

| Map size | Grid | Island footprint (approx., pre-wobble) | Notes |
|---|---|---|---|
| Tiny | 60x38 | ~19x14 (~265 tiles) | Below `MIN_ISLAND_TILES` - will warn, cramped |
| Small | 74x46 | ~23x17 (~390 tiles) | Just under the floor - may warn |
| Standard | 84x54 | ~27x20 (~540 tiles) | Solidly usable |
| Large | 96x60 | ~31x22 (~680 tiles) | Large |
| Huge | 106x66 | ~35x24 (~840 tiles) | Biggest |

Both `channelFraction` (defender-to-attacker gap) and `islandMeetGapFraction`
(gap between the two islands) trade directly against island size -
`channelFraction` went from 0.08 to 0.25 on request for much more separation
between the two sides, which eats into each island's *width* (their east
edge, height, and mutual gap are unchanged - only the west edge, right next
to the wider channel, moved). Combined with the earlier `islandMeetGapFraction`
bump, the islands are noticeably smaller than earlier versions of this map,
particularly on Tiny/Small - **Standard or up is recommended** now. Any size
still works; bigger sizes just make correspondingly bigger islands. If a
region ever falls under its size floor (`MIN_DEFENDER_TILES`/
`MIN_ISLAND_TILES`), it logs a console warning rather than failing.

## Structure

```
d-day-simulator/
├── d-day-simulator.modinfo         # mod entry point
├── config/config.xml               # registers the map in the frontend Maps table
├── config/game-effects.xml         # the attacker-island flat yield-bonus Modifier
├── text/en_us/DDaySimulatorMapText.xml  # Name/Description shown in the dropdown
├── maps/
│   ├── d-day-simulator-map.ts      # source of truth - edit this
│   ├── d-day-simulator-map.js      # compiled output the mod actually ships
│   ├── civ7-runtime.d.ts           # ambient types for the engine's own globals
│   └── tsconfig.json               # type-checks the map script in isolation
└── build-map.ts                    # type-stripping compile: .ts -> shipped .js
```

`config/config.xml` is what makes this show up as a selectable **Map Type**
in Advanced Options (alongside Continents Plus, Fractal, etc.) rather than
just being an importable script - same verified `{modId}relative/path`
registration pattern as `better-clover/config/config.xml`.

## Editing the map

The map script is authored in TypeScript (`maps/d-day-simulator-map.ts`),
per this project's TypeScript-only policy - the `.js` in `maps/` is a build
output, not something to hand-edit.

After changing the source:

```
npx tsc -p maps/tsconfig.json --noEmit   # type-check
npx tsx build-map.ts                     # compile to maps/d-day-simulator-map.js
```

`build-map.ts` uses esbuild in single-file transform mode: it strips types
only, it does not bundle or resolve imports. That matters because the map
script imports the engine's own modules by absolute in-game path (e.g.
`/base-standard/maps/map-globals.js`) - those specifiers must reach the
compiled `.js` byte-for-byte, unresolved, for the game to load them itself.

Most of the map's shape lives in the `CFG` object at the top of the file:
`wallWidth` (mountain wall thickness), `defenderFraction`/`beachFraction`
(how much of the west half is mainland vs beach), `channelFraction` (how
wide the open-water gap is), and `islandRightMarginFraction`/
`islandMeetGapFraction` (how much clearance the two islands keep from the
map's east edge and from each other). The flat island yield bonus itself
(+5, six yield types) lives in `config/game-effects.xml`, not in `CFG` -
change the `Amount`/`YieldType` arguments there and recompile isn't needed,
just redeploy the mod.

## Installing to test

Copy this entire `d-day-simulator` folder (the one containing
`d-day-simulator.modinfo`) into:

```
C:\Users\Jaydo\AppData\Local\Firaxis Games\Sid Meier's Civilization VII\Mods
```

No packaging or zipping needed.
