// ============================================================================
// D-DAY SIMULATOR      Civilization VII map script
// ----------------------------------------------------------------------------
// The map is split into two fixed halves, west (defender) and east (attacker).
//
// DEFENDER (west half): one single mainland landmass, ZERO resources.
//   - Its entire west shoreline (x = 0 .. wallWidth-1) is mountain terrain,
//     spanning the FULL map height (y = 0 .. height-1, poles included) - a
//     hard wall the attackers cannot land through, and one that still blocks
//     them even if they sail all the way around a horizontally-wrapped map.
//   - The mainland has no polar ocean gap either: it runs edge-to-edge from
//     y = 0 to y = height-1, same as the wall. North, south, and west are
//     all hard map/wall edges; only the east coastline (facing the channel)
//     is an organic, noise-wobbled edge.
//   - The interior (the "town zone") is mostly flat/hill land, grassland and
//     plains biomes - lots of buildable land for towns and cities.
//   - A short run inland of the beach, a spaced-out line of hill (with an
//     occasional mountain accent) ridges forms defensible high ground: each
//     one is a "[" bracket of raised terrain open toward the beach, so
//     defenders holding the rim get a hill bonus looking down on anyone
//     pushing off the sand (Civ VII's map-script API doesn't expose a way
//     to place true edge "Cliff" tiles - see carveDefensiveRidges - so this
//     is the closest real substitute: elevated, defensible terrain).
//   - The east edge of the mainland (the "beach zone") is a wide strip of
//     flat, sand-coloured land (desert biome, low rainfall - the closest
//     approximation Civ VII's biome system has to "beach") that directly
//     faces the open-water channel. This is what attackers hit first.
//   - No resources spawn anywhere on the mainland (or the channel islets
//     below) - generateResources() is a global engine pass, so this script
//     strips whatever it placed there afterward. See generateMap, Section 8.
//
// CHANNEL: besides the two attacker islands, a handful of tiny (1-3 tile)
//   stepping-stone islets are scattered through the open water off the
//   mainland's coast.
//
// ATTACKER (east half): two very large islands, north and south, each flush
//   against the map's top or bottom edge and growing inward, separated from
//   each other (a gap at the vertical middle), from the defender's beach,
//   and from the map's east edge, all by open ocean (see computeLayout /
//   generateEdgeIsland). Every tile is BIOME_TROPICAL and gets a flat +5 to
//   gold/science/culture/happiness/food/influence via a database Modifier
//   in config/game-effects.xml (biome is the exact, 100%-reliable way to
//   target "every island tile and nowhere else" - see the ISLAND_BIOME
//   comment further down for why), on top of a heavy named-resource quota
//   and several carved rivers on top of the engine's own river pass.
//
// Everything from expandCoasts() onward - call order, the shallow-water
// clamp, resource/start-position plumbing - follows the same verified
// pipeline as this repo's better-clover map script (itself adapted from the
// Six-Leaf Clover map, whose call order is confirmed against the real 1.4.2
// game files). Only the landmass geometry and zoning are new.
// ============================================================================

// The lines below import the engine's own map modules by absolute in-game
// path. TypeScript's ambient module declarations cannot model a specifier
// starting with "/" (TS2436: "relative module name"), so each import is
// individually suppressed for that one, expected, resolution error - the
// imported bindings fall back to `any`, same as the rest of this file's
// engine surface (see civ7-runtime.d.ts).
// @ts-ignore - engine-provided absolute path, see note above
import { PlayerRegion, assignStartPositionsFromTiles } from '/base-standard/maps/assign-starting-plots.js';
// @ts-ignore - engine-provided absolute path, see note above
import { expandCoasts, generateLakes, buildRainfallMap } from '/base-standard/maps/elevation-terrain-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import { addFeatures, designateBiomes } from '/base-standard/maps/feature-biome-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import * as globals from '/base-standard/maps/map-globals.js';
// @ts-ignore - engine-provided absolute path, see note above
import { auditMinimumResourcesPlacement } from '/base-standard/maps/map-utilities.js';
// @ts-ignore - engine-provided absolute path, see note above
import { addNaturalWonders } from '/base-standard/maps/natural-wonder-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import { generateResources } from '/base-standard/maps/resource-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import { addVolcanoes, addTundraVolcanoes } from '/base-standard/maps/volcano-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import { generateSnow, dumpPermanentSnow } from '/base-standard/maps/snow-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import { generateDiscoveries } from '/base-standard/maps/discovery-generator.js';
// @ts-ignore - engine-provided absolute path, see note above
import { assignAdvancedStartRegions } from '/base-standard/maps/assign-advanced-start-region.js';
// @ts-ignore - engine-provided absolute path, see note above
import { dumpTerrain, dumpBiomes, dumpResources, dumpContinents, dumpElevation, dumpRainfall, dumpFeatures } from '/base-standard/maps/map-debug-helpers.js';

// ============================================================================
// SECTION 1 - TUNING
// ============================================================================

interface DDayConfig {
    polarRows: number;
    wallWidth: number;          // thickness (in tiles) of the west mountain wall
    defenderFraction: number;   // fraction of (width - wallWidth) that is defender land
    beachFraction: number;      // fraction of the defender's land (from its east edge) that is beach
    channelFraction: number;    // fraction of total width left as open water between the two sides
    islandMinMargin: number;    // absolute-tile floor under the two fractional island margins below
    islandRightMarginFraction: number; // fraction of width kept as ocean between the islands and the east map edge
    islandMeetGapFraction: number;     // fraction of height kept as ocean where the two islands meet
    coastNoise: number;         // 0..1 wobble amplitude on the mainland's non-forced coastline
    islandCoastNoise: number;   // 0..1 wobble amplitude on the two attacker islands - kept low so they read as clean rectangles, not organic blobs
    townHillThreshold: number;
    townMountainThreshold: number;
    islandHillThreshold: number;
    islandMountainThreshold: number;
    riversPerIsland: number;
    naturalWonders: number;

    ridgeInset: number;         // tiles inland of the beach where each defensive ridge's mouth sits
    ridgeSpacing: number;       // approx. tiles of map height per ridge cluster

    channelIsletCount: number;  // number of small stepping-stone islets scattered in the channel
    channelIsletMaxSize: number; // max tiles per islet (min is always 1)

    islandResourceQuota: Record<string, number>;
    debugDump: boolean;
}

const CFG: DDayConfig = {
    polarRows: 3,
    wallWidth: 3,

    defenderFraction: 0.34,
    beachFraction: 0.24,
    // The open-water gap between the defender's beach and the attacker
    // islands. Bumped from 0.08 to 0.25 on request for much more separation -
    // the islands' west edge (xMin in computeLayout) simply moves further
    // east, eating into their width; their east edge, north/south span, and
    // the gap between them are untouched.
    channelFraction: 0.25,

    // The two islands now span from the map's top/bottom edge inward, and
    // from the channel to near the east edge (see computeLayout) - "very
    // large" almost by construction. These two margins are what keep them
    // from touching the east edge or each other.
    islandMinMargin: 3,
    islandRightMarginFraction: 0.05,
    // Much bigger than the coastal wobble margins on purpose - this is the
    // open-water gap between the two islands, not texture, and the first
    // version's 0.08 read as barely a strait.
    islandMeetGapFraction: 0.25,

    coastNoise: 0.10,
    // Low on purpose: the two attacker islands should read as clean
    // rectangles (per explicit feedback - the higher coastNoise this
    // started at cut deep bays/necks into them), not organic blobs. A small
    // amount still keeps the coastline from being a perfectly straight,
    // unnatural-looking line.
    islandCoastNoise: 0.03,

    townHillThreshold: 0.66,
    townMountainThreshold: 0.90,

    // Islands lean flatter/hillier than the mainland (more buildable
    // production tiles) with only rare mountains.
    islandHillThreshold: 0.58,
    islandMountainThreshold: 0.92,

    riversPerIsland: 3,
    naturalWonders: 6,

    ridgeInset: 3,
    ridgeSpacing: 10,

    channelIsletCount: 8,
    channelIsletMaxSize: 3,

    // Attackers: "tons of resources" across every yield, plus treasure
    // (islands are tagged Distant Lands - see tagLandmasses below). On top
    // of this, every attacker-island tile also gets a flat +5 to gold/
    // science/culture/happiness/food/influence via a database Modifier in
    // config/game-effects.xml, which targets exactly the BIOME_TROPICAL
    // tiles this script forces every island tile to use (see ISLAND_BIOME
    // below) - that bonus lives entirely in the XML, not here.
    islandResourceQuota: { food: 5, production: 9, gold: 6, science: 5, culture: 4, happiness: 4, factory: 7, treasure: 6 },

    debugDump: true,
};

// Biome ids used by the template, mapped to engine globals at stamp time.
const B = { TUNDRA: 0, PLAINS: 1, GRASSLAND: 2, DESERT: 3, TROPICAL: 4 } as const;
type BiomeId = typeof B[keyof typeof B];
const BIOME_RAINFALL: Record<BiomeId, number> = { 0: 40, 1: 60, 2: 110, 3: 15, 4: 190 };

// Every attacker-island tile is forced to BIOME_TROPICAL (see
// generateEdgeIsland) - not for climate realism, but because it's the exact,
// 100%-reliable discriminator config/game-effects.xml's Modifier uses to
// find "every attacker-island tile" and nowhere else. No tile outside the
// islands (mainland, beach, wall, or channel islets) ever uses this biome -
// generateDefender remaps any DESERT/TROPICAL noise result back to PLAINS,
// and the channel islets are hard-coded to PLAINS/GRASSLAND.
const ISLAND_BIOME: BiomeId = B.TROPICAL;

function engineBiome(b: BiomeId): any {
    switch (b) {
        case B.TUNDRA:    return globals.g_TundraBiome;
        case B.PLAINS:    return globals.g_PlainsBiome;
        case B.GRASSLAND: return globals.g_GrasslandBiome;
        case B.DESERT:    return globals.g_DesertBiome;
        default:          return globals.g_TropicalBiome;
    }
}

const CELL = { WATER: 0, FLAT: 1, HILL: 2, MOUNTAIN: 3 } as const;
type CellId = typeof CELL[keyof typeof CELL];

// Warning-only floors, purely informational (mirrors the same idea in
// better-clover-map.ts's MIN_USABLE_TILES).
const MIN_DEFENDER_TILES = 600;
const MIN_ISLAND_TILES = 400;

// ============================================================================
// SECTION 2 - DETERMINISTIC NOISE
// Same value-noise machinery as better-clover-map.ts: fixed seeds make the
// whole layout reproducible for a given grid size, and everything is sampled
// from smooth interpolated noise rather than TerrainBuilder.getRandomNumber.
// ============================================================================

function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

type NoiseFn = (u: number, v: number) => number;

function makeValueNoise(seed: number, gw: number, gh: number): NoiseFn {
    const rand = mulberry32(seed);
    const g: number[][] = [];
    for (let y = 0; y <= gh; y++) {
        const row: number[] = [];
        for (let x = 0; x <= gw; x++) row.push(rand());
        g.push(row);
    }
    return function (u, v) {
        u = Math.min(Math.max(u, 0), 0.9999);
        v = Math.min(Math.max(v, 0), 0.9999);
        const fx = u * gw, fy = v * gh;
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        const tx = fx - x0, ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const a = g[y0][x0] * (1 - sx) + g[y0][x0 + 1] * sx;
        const b = g[y0 + 1][x0] * (1 - sx) + g[y0 + 1][x0 + 1] * sx;
        return a * (1 - sy) + b * sy;
    };
}

function makeOctaves(baseSeed: number): NoiseFn {
    const layers: NoiseFn[] = [];
    for (let i = 0; i < 3; i++) layers.push(makeValueNoise(baseSeed + i, 4 + i * 3, 3 + i * 2));
    return function (u, v) {
        let total = 0, amp = 1, norm = 0;
        for (const n of layers) { total += n(u, v) * amp; norm += amp; amp *= 0.5; }
        return total / norm;
    };
}

// 1D noise, sampled by fixing the second axis - used for per-row/per-column
// coastline wobble where only one degree of freedom is needed.
function make1DNoise(seed: number, samples: number): (t: number) => number {
    const n2 = makeValueNoise(seed, samples, 2);
    return (t: number) => n2(t, 0.5);
}

interface NoiseFields { elevN: NoiseFn; tempN: NoiseFn; moistN: NoiseFn; }

function makeNoiseFields(seedBase: number): NoiseFields {
    return {
        elevN: makeOctaves(seedBase + 0x10),
        tempN: makeOctaves(seedBase + 0x20),
        moistN: makeOctaves(seedBase + 0x30),
    };
}

// Shared terrain/biome sampler - used for both the defender's town zone and
// every attacker island, with different hill/mountain thresholds.
function sampleCell(fields: NoiseFields, u: number, v: number, hillT: number, mountainT: number): { terrain: CellId; biome: BiomeId } {
    const e = fields.elevN(u, v);
    let terrain: CellId = CELL.FLAT;
    if (e > mountainT) terrain = CELL.MOUNTAIN;
    else if (e > hillT) terrain = CELL.HILL;

    const t = fields.tempN(u, v);
    const m = fields.moistN(u, v);
    let biome: BiomeId;
    if (t < 0.32) biome = B.TUNDRA;
    else if (t > 0.68) biome = (m > 0.45) ? B.TROPICAL : B.DESERT;
    else biome = (m > 0.50) ? B.GRASSLAND : B.PLAINS;

    return { terrain, biome };
}

// ============================================================================
// SECTION 3 - LAYOUT
// Fixed zoning, not a Voronoi partition: west wall -> town zone -> beach zone
// -> open channel -> two attacker islands, north and south. Every boundary
// scales with whatever grid actually loads.
// ============================================================================

// One edge-spanning island: it starts flush against the map's top edge
// (north) or bottom edge (south) - edgeY/growSign encode which - and grows
// inward for rowSpanNominal rows. xMin/xMax are its nominal west/east
// bounds; both, plus the inner (non-edge) row boundary, get noise wobble -
// only the edgeY row itself is a hard, un-wobbled map edge.
interface EdgeIslandSpec {
    id: string;
    xMin: number;
    xMax: number;
    edgeY: number;
    growSign: 1 | -1;
    rowSpanNominal: number;
}

interface Layout {
    wallEnd: number;           // x < wallEnd -> mountain wall (full height)
    beachZoneStart: number;    // x >= this (within defender land) -> beach
    defenderMaxRight: number;  // nominal (pre-wobble) east edge of the mainland
    channelEnd: number;        // == start of the attacker zone
    islands: EdgeIslandSpec[]; // [north, south]
}

function computeLayout(width: number, height: number): Layout {
    const wallEnd = CFG.wallWidth;
    const defenderSpan = Math.round((width - wallEnd) * CFG.defenderFraction);
    const defenderMaxRight = wallEnd + defenderSpan;
    const beachZoneStart = wallEnd + Math.round(defenderSpan * (1 - CFG.beachFraction));
    const channelWidth = Math.round(width * CFG.channelFraction);
    const islandsStart = defenderMaxRight + channelWidth;

    const rightMargin = Math.max(CFG.islandMinMargin, Math.round(width * CFG.islandRightMarginFraction));
    const xMin = islandsStart;
    const xMax = width - 1 - rightMargin;

    const meetGap = Math.max(CFG.islandMinMargin, Math.round(height * CFG.islandMeetGapFraction));
    const rowSpanNominal = Math.floor((height - meetGap) / 2);

    const islands: EdgeIslandSpec[] = [
        { id: 'north', xMin, xMax, edgeY: 0, growSign: 1, rowSpanNominal },
        { id: 'south', xMin, xMax, edgeY: height - 1, growSign: -1, rowSpanNominal },
    ];

    console.log(`D-DAY SIMULATOR: grid ${width}x${height} -> wall=0..${wallEnd} ` +
        `defenderRight=${defenderMaxRight} beachFrom=${beachZoneStart} channelEnd=${islandsStart} ` +
        `islands x=[${xMin}..${xMax}] rowSpan=${rowSpanNominal} meetGap=${meetGap} rightMargin=${rightMargin}`);

    return { wallEnd, beachZoneStart, defenderMaxRight, channelEnd: islandsStart, islands };
}

// ============================================================================
// SECTION 4 - GENERATION
// ============================================================================

interface Candidate { x: number; y: number; terrain: CellId; biome: BiomeId; }
interface Tile { x: number; y: number; biome: BiomeId; }
interface Region { id: string; tiles: Tile[]; }

function keepLargestBlob(cells: Candidate[]): Candidate[] {
    if (cells.length === 0) return cells;
    const key = (x: number, y: number) => x * 100000 + y;
    const map = new Map<number, Candidate>();
    for (const c of cells) map.set(key(c.x, c.y), c);

    const seen = new Set<number>();
    let bestBlob: number[] = [];
    for (const start of map.keys()) {
        if (seen.has(start)) continue;
        const stack = [start], blob: number[] = [];
        seen.add(start);
        while (stack.length) {
            const k = stack.pop() as number;
            blob.push(k);
            const c = map.get(k)!;
            const nbrs = [key(c.x - 1, c.y), key(c.x + 1, c.y), key(c.x, c.y - 1), key(c.x, c.y + 1)];
            for (const n of nbrs) {
                if (map.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
            }
        }
        if (blob.length > bestBlob.length) bestBlob = blob;
    }
    return bestBlob.map(k => map.get(k)!);
}

// Stamps the west mountain wall (full map height, always land), then the
// rest of the mainland as a wobbled rectangle. Only the east coastline
// (facing the channel) gets noise wobble - north, south, and west are all
// hard edges (the map edge itself, or the wall), so the mainland runs flush
// to the top and bottom of the map with no polar ocean gap, and stays flush
// against the wall on the west - one simply-connected landmass, never
// fragmented.
function generateDefender(width: number, height: number, layout: Layout): Region {
    const tiles: Tile[] = [];

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < layout.wallEnd; x++) {
            TerrainBuilder.setTerrainType(x, y, globals.g_MountainTerrain);
            const biome: BiomeId = (y < CFG.polarRows || y >= height - CFG.polarRows) ? B.TUNDRA : B.PLAINS;
            tiles.push({ x, y, biome });
        }
    }

    const rightNoise = make1DNoise(0xD0D1, 6);
    const fields = makeNoiseFields(0xD0D4);

    const zoneSpan = layout.defenderMaxRight - layout.wallEnd;
    const wobbleAmpX = Math.round(zoneSpan * CFG.coastNoise);

    for (let y = 0; y < height; y++) {
        const vRow = y / height;
        const eastWobble = Math.round((rightNoise(vRow) - 0.5) * 2 * wobbleAmpX);
        const rightEdge = layout.defenderMaxRight + eastWobble;

        for (let x = layout.wallEnd; x < rightEdge; x++) {
            const uCol = (x - layout.wallEnd) / zoneSpan;

            const isBeach = x >= layout.beachZoneStart;
            let terrain: CellId = CELL.FLAT;
            let biome: BiomeId;

            if (isBeach) {
                // Beach: always flat, always sand - what the attackers land
                // on first, no hills or mountains to break up the strip.
                biome = B.DESERT;
            } else {
                const sample = sampleCell(fields, uCol, vRow, CFG.townHillThreshold, CFG.townMountainThreshold);
                terrain = sample.terrain;
                biome = (sample.biome === B.DESERT || sample.biome === B.TROPICAL) ? B.PLAINS : sample.biome;
            }

            let engTerrain = globals.g_FlatTerrain;
            if (terrain === CELL.HILL) engTerrain = globals.g_HillTerrain;
            else if (terrain === CELL.MOUNTAIN) engTerrain = globals.g_MountainTerrain;
            TerrainBuilder.setTerrainType(x, y, engTerrain);
            tiles.push({ x, y, biome });
        }
    }

    console.log(`D-DAY SIMULATOR: defender mainland -> ${tiles.length} land tiles`);
    return { id: 'defender', tiles };
}

// "Cliffs right after the beach" - Civ VII's map-script API only exposes
// GameplayMap.isCliffCrossing() as a read; there is no exposed way to force
// a specific edge into a true engine "Cliff" (that's an automatic byproduct
// of native elevation generation at coastlines, not something a script can
// place - confirmed against the real 1.4.2 game files, base-standard/maps/
// map-utilities.js and elevation-terrain-generator.js). The practical
// substitute with the same gameplay effect - defensible high ground - is
// hills (a real combat/defence bonus in Civ VII), with an occasional
// mountain accent. Each cluster is a "[" bracket a few tiles inland of the
// beach, open toward it, so the interior stays walkable town-zone land while
// the rim gives defenders looking down on the beach a real advantage.
function carveDefensiveRidges(defender: Region, layout: Layout, height: number): void {
    const landSet = new Set(defender.tiles.map(t => `${t.x},${t.y}`));
    const inLand = (x: number, y: number) => landSet.has(`${x},${y}`);

    const cx = layout.beachZoneStart - CFG.ridgeInset;
    const margin = Math.max(2, Math.round(height * 0.04));
    const usable = Math.max(1, height - 2 * margin);
    const count = Math.max(3, Math.round(height / CFG.ridgeSpacing));
    const jitterNoise = make1DNoise(0xC11FF, 6);

    // A "[" bracket open to the east (toward the beach): a west spine plus
    // north/south arms curling back east, leaving the mouth open.
    const offsets: [number, number, CellId][] = [
        [-2, -2, CELL.HILL], [-1, -2, CELL.HILL], [0, -2, CELL.HILL],
        [-2, -1, CELL.HILL], [-2, 0, CELL.MOUNTAIN], [-2, 1, CELL.HILL],
        [-1, 2, CELL.HILL], [0, 2, CELL.HILL],
    ];

    let placed = 0;
    for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const jitter = Math.round((jitterNoise(t) - 0.5) * 2 * (usable / count) * 0.4);
        const cy = margin + Math.round(usable * t) + jitter;

        for (const [dx, dy, cell] of offsets) {
            const x = cx + dx, y = cy + dy;
            if (x >= layout.beachZoneStart) continue; // never touch the beach itself
            if (!inLand(x, y)) continue; // stay inside the mainland's actual footprint
            const engTerrain = cell === CELL.MOUNTAIN ? globals.g_MountainTerrain : globals.g_HillTerrain;
            TerrainBuilder.setTerrainType(x, y, engTerrain);
        }
        placed++;
    }

    console.log(`D-DAY SIMULATOR: carved ${placed} defensive ridge position(s) inland of the beach`);
}

// One edge-spanning island (see EdgeIslandSpec): flush against the map's
// top or bottom edge - that row is never trimmed, so the island always
// actually reaches it - and everything else (west/east bounds, and the
// inner row boundary where it "meets" the other island) gets independent
// per-row/per-column noise wobble, evaluated per tile like generateOneIsland
// used to do with a radius, just against two independent bounds instead of
// one. Every tile's biome is forced to ISLAND_BIOME (BIOME_TROPICAL) -
// config/game-effects.xml relies on that being 100% true for every attacker
// island tile and nowhere else (see the ISLAND_BIOME comment above).
function generateEdgeIsland(spec: EdgeIslandSpec, height: number, seed: number): Region {
    const { xMin, xMax, edgeY, growSign, rowSpanNominal } = spec;
    const fields = makeNoiseFields(seed);
    const westNoise = make1DNoise(seed + 0x51, 6);
    const eastNoise = make1DNoise(seed + 0x52, 6);
    const innerNoise = make1DNoise(seed + 0x53, 6);

    const colSpan = xMax - xMin;
    const wobbleAmpX = Math.round(colSpan * CFG.islandCoastNoise);
    const wobbleAmpRow = Math.round(rowSpanNominal * CFG.islandCoastNoise);

    const candidates: Candidate[] = [];
    for (let ry = 0; ry <= rowSpanNominal + wobbleAmpRow; ry++) {
        const y = edgeY + growSign * ry;
        if (y < 0 || y >= height) break;
        const rowT = Math.min(1, ry / rowSpanNominal);

        const westWobble = Math.round((westNoise(rowT) - 0.5) * 2 * wobbleAmpX);
        const eastWobble = Math.round((eastNoise(rowT) - 0.5) * 2 * wobbleAmpX);
        const left = Math.max(0, xMin + westWobble);
        const right = xMax + eastWobble;

        for (let x = left; x <= right; x++) {
            const colU = Math.min(1, Math.max(0, (x - xMin) / colSpan));
            const innerWobble = Math.round((innerNoise(colU) - 0.5) * 2 * wobbleAmpRow);
            if (ry > rowSpanNominal + innerWobble) continue;

            const sample = sampleCell(fields, colU, rowT, CFG.islandHillThreshold, CFG.islandMountainThreshold);
            candidates.push({ x, y, terrain: sample.terrain, biome: ISLAND_BIOME });
        }
    }

    const kept = keepLargestBlob(candidates);
    const tiles: Tile[] = [];
    for (const c of kept) {
        let engTerrain = globals.g_FlatTerrain;
        if (c.terrain === CELL.HILL) engTerrain = globals.g_HillTerrain;
        else if (c.terrain === CELL.MOUNTAIN) engTerrain = globals.g_MountainTerrain;
        TerrainBuilder.setTerrainType(c.x, c.y, engTerrain);
        tiles.push({ x: c.x, y: c.y, biome: c.biome });
    }

    console.log(`D-DAY SIMULATOR: attacker island ${spec.id} -> ${tiles.length} land tiles`);
    return { id: spec.id, tiles };
}

function generateIslands(layout: Layout, height: number): Region[] {
    return layout.islands.map((spec, idx) => generateEdgeIsland(spec, height, 0xEA57 + idx * 0x111));
}

// Small (1-3 tile) stepping-stone islets scattered through the channel, off
// the mainland's coast - biased toward the mainland side rather than
// clustered against the attacker islands. Must run after generateDefender()
// and generateIslands() (it probes GameplayMap.isWater() to avoid landing on
// anything already stamped) and before AreaBuilder.recalculateAreas().
function generateChannelIslets(layout: Layout, height: number, count: number): Region[] {
    const channelWidth = layout.channelEnd - layout.defenderMaxRight;
    if (channelWidth < 4) {
        console.log('D-DAY SIMULATOR: channel too narrow for islets, skipping');
        return [];
    }

    const rand = mulberry32(0x15FE7);
    const regions: Region[] = [];

    for (let i = 0; i < count; i++) {
        const cy = Math.round(((i + 0.5) / count) * height);
        const cx = layout.defenderMaxRight + 2 + Math.round(rand() * Math.max(1, channelWidth - 4));
        if (cy < 0 || cy >= height) continue;
        if (!GameplayMap.isWater(cx, cy)) continue; // something already claimed this spot

        const size = 1 + Math.floor(rand() * CFG.channelIsletMaxSize);
        const biome: BiomeId = rand() < 0.5 ? B.PLAINS : B.GRASSLAND;
        const tiles: Tile[] = [{ x: cx, y: cy, biome }];
        const used = new Set<string>([`${cx},${cy}`]);
        TerrainBuilder.setTerrainType(cx, cy, globals.g_FlatTerrain);

        let attempts = 0;
        while (tiles.length < size && attempts < 8) {
            attempts++;
            const base = tiles[Math.floor(rand() * tiles.length)];
            const dir = Math.floor(rand() * DirectionTypes.NUM_DIRECTION_TYPES);
            const adj = GameplayMap.getAdjacentPlotLocation({ x: base.x, y: base.y }, dir);
            const key = `${adj.x},${adj.y}`;
            if (used.has(key) || !GameplayMap.isWater(adj.x, adj.y)) continue;
            used.add(key);
            tiles.push({ x: adj.x, y: adj.y, biome });
            TerrainBuilder.setTerrainType(adj.x, adj.y, globals.g_FlatTerrain);
        }

        regions.push({ id: `islet-${i}`, tiles });
    }

    console.log(`D-DAY SIMULATOR: scattered ${regions.length} small channel islet(s)`);
    return regions;
}

// ============================================================================
// SECTION 5 - LANDMASS TAGGING
// Mainland (and its channel islets) is the home continent (WEST). Attacker
// islands are tagged EAST - Distant Lands for every attacking player at
// once, so treasure resources spawn there on top of the heavy
// islandResourceQuota.
// ============================================================================

function tagLandmasses(defender: Region, islands: Region[], islets: Region[]): void {
    for (const t of defender.tiles) {
        TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_WEST);
    }
    for (const isle of islets) {
        for (const t of isle.tiles) {
            TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_WEST);
        }
    }
    for (const isle of islands) {
        for (const t of isle.tiles) {
            TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_EAST);
        }
    }
    console.log('D-DAY SIMULATOR: region ids set - mainland+islets WEST, attacker islands EAST (Distant Lands)');
}

// Same fix as better-clover-map.ts: the stock expandCoasts() has a 1-in-4
// chance to turn ocean adjacent to another COAST tile into coast too, which
// can chain across a narrow gap and bridge two landmasses with shallow
// water - letting an early coast-only boat cross the channel without ever
// touching open ocean. This reverts any coast tile not actually touching
// land back to deep ocean, so the channel and island gaps stay real
// barriers. Must run before generateLakes(), which deliberately creates
// coast tiles further from land (a lake's interior) that this would
// otherwise wrongly revert.
function enforceShallowWaterLimit(width: number, height: number): void {
    const toRevert: { x: number; y: number }[] = [];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (GameplayMap.getTerrainType(x, y) !== globals.g_CoastTerrain) continue;

            let touchesLand = false;
            for (let dir = 0; dir < DirectionTypes.NUM_DIRECTION_TYPES; dir++) {
                const adj = GameplayMap.getAdjacentPlotLocation({ x, y }, dir);
                if (!GameplayMap.isWater(adj.x, adj.y)) { touchesLand = true; break; }
            }
            if (!touchesLand) toRevert.push({ x, y });
        }
    }

    for (const t of toRevert) {
        TerrainBuilder.setTerrainType(t.x, t.y, globals.g_OceanTerrain);
        TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_NONE);
    }

    console.log(`D-DAY SIMULATOR: reverted ${toRevert.length} shallow-water tile(s) not adjacent to land back to deep ocean`);
}

// ============================================================================
// SECTION 6 - BIOMES
// ============================================================================

function applyTemplateBiomes(regions: Region[]): void {
    for (const region of regions) {
        for (const t of region.tiles) {
            TerrainBuilder.setBiomeType(t.x, t.y, engineBiome(t.biome));
            TerrainBuilder.setRainfall(t.x, t.y, BIOME_RAINFALL[t.biome]);
        }
    }
}

// ============================================================================
// SECTION 7 - RIVERS AND RESOURCES
// ============================================================================

function hasNavigableRiver(tiles: Tile[]): boolean {
    return tiles.some(t => GameplayMap.getTerrainType(t.x, t.y) === globals.g_NavigableRiverTerrain);
}

function carveNavigableRiver(tiles: Tile[], start: Tile): boolean {
    let target: Tile | null = null, bestDist = 1e9;
    for (const t of tiles) {
        if (!GameplayMap.isCoastalLand(t.x, t.y)) continue;
        const d = GameplayMap.getPlotDistance(start.x, start.y, t.x, t.y);
        if (d < bestDist) { bestDist = d; target = t; }
    }
    if (!target) return false;

    let x = start.x, y = start.y, guard = 0;
    while ((x !== target.x || y !== target.y) && guard++ < 64) {
        if (!GameplayMap.isMountain(x, y)) {
            TerrainBuilder.setTerrainType(x, y, globals.g_NavigableRiverTerrain);
        }
        if (x !== target.x) x += Math.sign(target.x - x);
        else y += Math.sign(target.y - y);
    }
    return true;
}

// "Lots of rivers": carves several fallback rivers per island (spread out by
// starting from distinct high-elevation points), on top of whatever
// TerrainBuilder.modelRivers() already carved naturally.
function carveRiversForIsland(island: Region, count: number): void {
    let remaining = count;
    if (hasNavigableRiver(island.tiles)) remaining -= 1;
    if (remaining <= 0) return;

    const byElevation = island.tiles
        .filter(t => !GameplayMap.isMountain(t.x, t.y))
        .map(t => ({ t, e: GameplayMap.getElevation(t.x, t.y) }))
        .sort((a, b) => b.e - a.e);

    const usedBuckets = new Set<string>();
    let carved = 0;
    for (const { t } of byElevation) {
        if (carved >= remaining) break;
        const bucket = `${Math.round(t.x / 4)},${Math.round(t.y / 4)}`;
        if (usedBuckets.has(bucket)) continue;
        usedBuckets.add(bucket);
        if (carveNavigableRiver(island.tiles, t)) carved++;
    }
    console.log(`D-DAY SIMULATOR: carved ${carved} additional river(s) on ${island.id}`);
}

const RESOURCE_ROLES: Record<string, string[]> = {
    food:       ['RESOURCE_WHEAT', 'RESOURCE_FISH', 'RESOURCE_RICE', 'RESOURCE_MAIZE', 'RESOURCE_SHEEP'],
    production: ['RESOURCE_IRON', 'RESOURCE_HORSES', 'RESOURCE_STONE', 'RESOURCE_WHALES'],
    gold:       ['RESOURCE_GOLD', 'RESOURCE_SILVER', 'RESOURCE_SALT', 'RESOURCE_FURS'],
    science:    ['RESOURCE_LAPIS_LAZULI', 'RESOURCE_JADE', 'RESOURCE_MARBLE'],
    culture:    ['RESOURCE_DYES', 'RESOURCE_IVORY', 'RESOURCE_SILK'],
    happiness:  ['RESOURCE_WINE', 'RESOURCE_INCENSE', 'RESOURCE_CAMELS'],
    treasure:   ['RESOURCE_SUGAR', 'RESOURCE_SPICES', 'RESOURCE_TEA', 'RESOURCE_COCOA'],
    factory:    ['RESOURCE_COAL', 'RESOURCE_OIL', 'RESOURCE_RUBBER', 'RESOURCE_NITER'],
};

function placeQuota(region: Region, quota: Record<string, number>, seed: number): void {
    const rand = mulberry32(seed);
    const pool = region.tiles.slice();
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    let cursor = 0;
    for (const [role, count] of Object.entries(quota)) {
        const candidates = RESOURCE_ROLES[role] || [];
        let placed = 0, attempts = 0;
        while (placed < count && attempts < pool.length * 2) {
            attempts++;
            const tile = pool[cursor % pool.length];
            cursor++;
            if (GameplayMap.isMountain(tile.x, tile.y)) continue;
            if (GameplayMap.getResourceType(tile.x, tile.y) !== ResourceTypes.NO_RESOURCE) continue;
            for (const name of candidates) {
                const h = Database.makeHash(name);
                if (ResourceBuilder.canHaveResource(tile.x, tile.y, h, false)) {
                    ResourceBuilder.setResourceType(tile.x, tile.y, h);
                    placed++;
                    break;
                }
            }
        }
        if (placed < count) {
            console.log(`D-DAY SIMULATOR: WARNING ${region.id} got ${placed}/${count} of '${role}'. ` +
                        `Check the resource names in RESOURCE_ROLES against your install.`);
        }
    }
}

// ============================================================================
// SECTION 8 - MAIN
// ============================================================================

function requestMapData(initParams: any): void {
    console.log(`D-DAY SIMULATOR: requestMapData ${initParams.width} x ${initParams.height}`);
    engine.call('SetMapInitData', initParams);
}

function generateMap(): void {
    console.log('D-DAY SIMULATOR: ==== generation start ====');
    const width = GameplayMap.getGridWidth();
    const height = GameplayMap.getGridHeight();

    // 8.1 Drown the world
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            TerrainBuilder.setTerrainType(x, y, globals.g_OceanTerrain);

    // 8.2 Fixed west/east zoning: defender mainland, then two edge-spanning attacker islands
    const layout = computeLayout(width, height);
    const defender = generateDefender(width, height, layout);
    carveDefensiveRidges(defender, layout, height);
    const islands = generateIslands(layout, height);
    const islets = generateChannelIslets(layout, height, CFG.channelIsletCount);
    const allRegions = [defender, ...islands, ...islets];
    AreaBuilder.recalculateAreas();

    if (defender.tiles.length < MIN_DEFENDER_TILES) {
        console.log('D-DAY SIMULATOR: ******************************************************');
        console.log(`D-DAY SIMULATOR: DEFENDER MAINLAND SMALL - only ${defender.tiles.length} land tiles.`);
        console.log('D-DAY SIMULATOR: Consider a larger map size.');
        console.log('D-DAY SIMULATOR: ******************************************************');
    }
    for (const isle of islands) {
        if (isle.tiles.length < MIN_ISLAND_TILES) {
            console.log('D-DAY SIMULATOR: ******************************************************');
            console.log(`D-DAY SIMULATOR: ${isle.id} SMALL - only ${isle.tiles.length} land tiles.`);
            console.log('D-DAY SIMULATOR: Consider a larger map size.');
            console.log('D-DAY SIMULATOR: ******************************************************');
        }
    }

    // 8.3 Tag landmasses (defender+islets WEST, attacker islands EAST/Distant Lands)
    tagLandmasses(defender, islands, islets);

    // ------------------------------------------------------------------
    // 8.4 onward mirrors the call order in base-standard/maps/continents.js,
    // same verified pipeline this repo's better-clover-map.ts uses.
    // ------------------------------------------------------------------

    const uiMapSize = GameplayMap.getMapSize();
    const mapInfo = GameInfo.Maps.lookup(uiMapSize);
    const iNumNaturalWonders = mapInfo ? mapInfo.NumNaturalWonders : CFG.naturalWonders;
    const iTilesPerLake = mapInfo ? mapInfo.LakeGenerationFrequency : 22;

    const aliveMajors = Players.getAliveMajorIds();
    // Default to 3 (1 defender + 2 attackers, one per island) when previewed
    // outside a live game session.
    const iNumPlayers = aliveMajors.length > 0 ? aliveMajors.length : 3;
    console.log(`D-DAY SIMULATOR: placing ${iNumPlayers} player(s) - player 0 defends, the rest attack`);
    if (iNumPlayers > 1 + islands.length) {
        console.log('D-DAY SIMULATOR: ******************************************************');
        console.log(`D-DAY SIMULATOR: ${iNumPlayers} players but only ${islands.length} attacker islands -`);
        console.log('D-DAY SIMULATOR: each island still gets exactly one player; everyone beyond');
        console.log('D-DAY SIMULATOR: that spawns on the defending mainland instead.');
        console.log('D-DAY SIMULATOR: ******************************************************');
    }

    TerrainBuilder.validateAndFixTerrain();
    expandCoasts(width, height);
    enforceShallowWaterLimit(width, height);
    AreaBuilder.recalculateAreas();
    TerrainBuilder.stampContinents();

    addVolcanoes(width, height);
    generateLakes(width, height, iTilesPerLake);
    AreaBuilder.recalculateAreas();

    TerrainBuilder.buildElevation();
    buildRainfallMap(width, height);

    TerrainBuilder.modelRivers(6, 18, globals.g_NavigableRiverTerrain);
    TerrainBuilder.validateAndFixTerrain();
    TerrainBuilder.defineNamedRivers();
    for (const isle of islands) carveRiversForIsland(isle, CFG.riversPerIsland);
    TerrainBuilder.validateAndFixTerrain();

    designateBiomes(width, height);
    applyTemplateBiomes(allRegions);

    addTundraVolcanoes(width, height);
    addNaturalWonders(width, height, iNumNaturalWonders);
    TerrainBuilder.addFloodplains(4, 10);
    addFeatures(width, height);
    TerrainBuilder.validateAndFixTerrain();
    AreaBuilder.recalculateAreas();
    TerrainBuilder.storeWaterData();
    generateSnow(width, height);

    if (CFG.debugDump) {
        dumpContinents(width, height);
        dumpTerrain(width, height);
        dumpElevation(width, height);
        dumpRainfall(width, height);
        dumpBiomes(width, height);
        dumpFeatures(width, height);
        dumpPermanentSnow(width, height);
    }

    // The defending side gets ZERO resources: generateResources() is a
    // global engine pass with no per-region opt-out, so run it first, then
    // strip anything it placed on the mainland or the tiny channel islets
    // (both tagged WEST - see tagLandmasses). Only the attacker islands keep
    // (and add to, via placeQuota) whatever resources land there.
    generateResources(width, height);
    for (const t of defender.tiles) ResourceBuilder.setResourceType(t.x, t.y, ResourceTypes.NO_RESOURCE);
    for (const isle of islets) {
        for (const t of isle.tiles) ResourceBuilder.setResourceType(t.x, t.y, ResourceTypes.NO_RESOURCE);
    }
    console.log('D-DAY SIMULATOR: cleared all resources from the defending side (mainland + channel islets)');

    islands.forEach((isle, idx) => placeQuota(isle, CFG.islandResourceQuota, 0xEA57 + idx * 0x111));

    // ------------------------------------------------------------------
    // Start positions: exactly one player per attacker island, never
    // shared. Player 0 always defends; any player beyond one-per-island
    // (i.e. beyond islands.length attackers) also defends, splitting the
    // mainland's town zone with player 0 instead of crowding onto an
    // island.
    // ------------------------------------------------------------------
    const townTiles = defender.tiles.filter(t => t.x >= layout.wallEnd && t.x < layout.beachZoneStart);

    const attackerPlayers: number[] = [];
    const defenderPlayers: number[] = [0];
    for (let i = 1; i < iNumPlayers; i++) {
        if (attackerPlayers.length < islands.length) attackerPlayers.push(i);
        else defenderPlayers.push(i);
    }

    const playerRegions: any[] = [];

    function splitTilesAmong(tiles: Tile[], owners: number[], landmassId: any): void {
        const sorted = owners.length <= 1 ? tiles : tiles.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y));
        const per = Math.floor(sorted.length / owners.length);
        owners.forEach((playerIdx, idx) => {
            const start = idx * per;
            const end = idx === owners.length - 1 ? sorted.length : start + per;
            const region = new PlayerRegion();
            region.tiles = sorted.slice(start, end).map(t => ({ x: t.x, y: t.y }));
            region.landmassId = landmassId;
            region.regionId = playerIdx;
            playerRegions.push(region);
        });
    }

    splitTilesAmong(townTiles, defenderPlayers, LandmassRegion.LANDMASS_REGION_WEST);
    console.log(`D-DAY SIMULATOR: defender mainland -> player(s) ${defenderPlayers.join(', ')}, ${townTiles.length} town-zone tiles`);

    islands.forEach((isle, k) => {
        const owner = attackerPlayers[k];
        if (owner === undefined) {
            console.log(`D-DAY SIMULATOR: island ${k} (${isle.id}) has no attacker - left unclaimed`);
            return;
        }
        splitTilesAmong(isle.tiles, [owner], LandmassRegion.LANDMASS_REGION_EAST);
        console.log(`D-DAY SIMULATOR: start region ${owner} -> island ${k} (${isle.id}), ${isle.tiles.length} tiles`);
    });

    playerRegions.sort((a, b) => a.regionId - b.regionId);
    const startPositions = assignStartPositionsFromTiles(playerRegions);

    generateDiscoveries(width, height, startPositions, CFG.polarRows);

    if (CFG.debugDump) {
        auditMinimumResourcesPlacement(width, height);
        dumpResources(width, height);
    }

    FertilityBuilder.recalculate();
    assignAdvancedStartRegions();

    console.log('D-DAY SIMULATOR: ==== generation complete ====');
}

engine.on('RequestMapInitData', requestMapData);
engine.on('GenerateMap', generateMap);
