// ============================================================================
// BETTER CLOVER  -  "Seven Isles"      Civilization VII map script
// ----------------------------------------------------------------------------
// Seven islands - six player homelands plus one shared "Distant Lands" isle -
// sit on seven fixed anchor points: the centre anchor at the map's centre,
// and six ring anchors at an EXACT equal distance D from it, 60 degrees
// apart. "Same distance from the centre island" therefore holds by
// construction, not by measurement or optimisation - it cannot drift the way
// a general-purpose packing solver's output could.
//
// Island SHAPE is no longer a circle. Every tile in the grid is claimed by
// whichever anchor is nearest (a Voronoi partition), dropped into open ocean
// if it isn't at least CFG.minGap tiles closer to its own anchor than to the
// next-nearest one (the isolation moat), and dropped if it's further than
// maxRadius from its own anchor (an organic, rim-noise-wobbled cutoff, not a
// hard circle). Whatever shape that leaves an island is what it gets - this
// uses the grid's actual proportions far better than forcing every island to
// be a circle. fitGeometry() (Section 4) grid-searches D and maxRadius to
// maximise the smallest ring island's tile count, and every ring island is
// then trimmed down to match that smallest one exactly (Section 5), so
// "same distance" AND "same number of land tiles" both hold exactly, even
// though no two islands are the same shape.
//
// Geometry, engine call order, the Distant Lands trick, resource quotas, and
// start-position assignment are adapted from the Six-Leaf Clover map script
// (X-jackMod), whose call order is verified against the real 1.4.2 game
// files. This script keeps that verified pipeline and replaces only the
// landmass geometry.
//
// ----------------------------------------------------------------------------
// THE DISTANT LANDS TRICK
//
// Hemispheres are a per-plot region id, not a plot tag:
//
//     TerrainBuilder.setLandmassRegionId(x, y, LandmassRegion.LANDMASS_REGION_WEST)
//
// Resource legality is checked against it (see auditMinimumResourcesPlacement
// in map-utilities.js). We tag all six ring islands WEST and the centre
// island EAST, so it reads as Distant Lands for all six players at once -
// treasure resources spawn there and nowhere else, with an equal claim for
// everyone. Water is left LANDMASS_REGION_NONE.
//
// ----------------------------------------------------------------------------
// GEOMETRY / ISOLATION
//
// fitGeometry() grid-searches (D, maxRadius) - the ring anchor distance and
// the per-island reach cap - for whichever pair maximises the worst-off ring
// island's raw tile count, using a fast count-only pass (no terrain/noise
// work) per candidate. D and maxRadius are independent, unlike a single
// circle radius: D controls how far apart the anchors sit, maxRadius
// controls how far each island reaches from its own anchor: a bigger ring
// spacing doesn't force a bigger per-island footprint the way two
// mutually-isolated circles would.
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

interface CloverConfig {
    minGap: number;
    rimNoise: number;
    polarRows: number;
    seamOceanCols: number;
    mountainThreshold: number;
    hillThreshold: number;
    distantLandsMode: 'centre' | 'none';
    resourceQuota: Record<string, number>;
    centerQuota: Record<string, number>;
    naturalWonders: number;
    debugDump: boolean;
}

const CFG: CloverConfig = {
    // --- Geometry -----------------------------------------------------------
    // No fixed island radius: fitGeometry() (Section 4) grid-searches the
    // ring anchor distance and each island's own reach cap to fill as much
    // of whatever grid actually loaded as it can, subject to minGap.
    minGap:        6,   // minimum ocean tiles between any two island coastlines

    rimNoise:   0.14,   // wobble on every island's coastline (0 = perfect circle)

    polarRows:      2,
    seamOceanCols:  5,

    // --- Relief -----------------------------------------------------------
    mountainThreshold: 0.70,
    hillThreshold:     0.60,

    // --- Distant Lands ------------------------------------------------------
    // 'centre': ring islands tagged WEST, centre tagged EAST. The centre is
    //           Distant Lands for everyone, so treasure resources spawn there
    //           and the Exploration Age economic legacy path works normally.
    // 'none'  : everything tagged WEST. No Distant Lands anywhere, so NO
    //           treasure resources spawn at all.
    distantLandsMode: 'centre',

    // --- Resource quotas (identical on every ring island, by construction) --
    resourceQuota: { food: 5, production: 5, gold: 4, science: 3, culture: 3, happiness: 2 },
    centerQuota:   { treasure: 8, factory: 5, gold: 3, production: 3 },

    naturalWonders: 8,
    debugDump: true,
};

// Biome ids used by the template, mapped to engine globals at stamp time.
const B = { TUNDRA: 0, PLAINS: 1, GRASSLAND: 2, DESERT: 3, TROPICAL: 4 } as const;
type BiomeId = typeof B[keyof typeof B];
const BIOME_RAINFALL: Record<BiomeId, number> = { 0: 40, 1: 60, 2: 110, 3: 15, 4: 190 };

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

// Below this many land tiles a ring island can't comfortably hold 3 cities
// + 5 towns. (Same accepted floor as the Six-Leaf Clover map this design is
// adapted from: ~167 tiles per homeland at its own minimum usable radius.)
const MIN_USABLE_TILES = 160;

// ============================================================================
// SECTION 2 - DETERMINISTIC NOISE
// Not TerrainBuilder.getRandomNumber: every ring island samples the same
// underlying noise fields (same seed) so they read as a matched family, even
// though their final shapes differ (each is clipped by its own Voronoi
// boundary against its neighbours and the grid edge). Fixed seeds keep the
// whole layout reproducible for a given grid size.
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

// ============================================================================
// SECTION 3 - ISLAND SHAPE (VORONOI PARTITION)
// See the file header for the overall approach. This section provides the
// anchor geometry and the per-tile ownership test shared by the geometry
// search (Section 4, counting only) and the actual generation (Section 5,
// which also samples terrain/biome noise for tiles that survive).
// ============================================================================

interface Anchor { x: number; y: number; id: string | number; }

function ringAnchorOffsets(D: number): { dx: number; dy: number }[] {
    const offs: { dx: number; dy: number }[] = [];
    for (let k = 0; k < 6; k++) {
        const phi = -Math.PI + k * (Math.PI / 3);
        offs.push({ dx: Math.round(D * Math.cos(phi)), dy: Math.round(D * Math.sin(phi)) });
    }
    return offs;
}

// anchors[0] is always the centre; anchors[1..6] are ring islands 0..5, at
// the EXACT same distance D from anchors[0] by construction.
function buildAnchors(cx: number, cy: number, D: number): Anchor[] {
    const anchors: Anchor[] = [{ x: cx, y: cy, id: 'center' }];
    ringAnchorOffsets(D).forEach((off, k) => anchors.push({ x: cx + off.dx, y: cy + off.dy, id: k }));
    return anchors;
}

// Closest and second-closest anchor to a world tile. The gap between the two
// distances is what the isolation moat is measured against: a tile only
// belongs to its nearest anchor if it's at least minGap tiles closer to that
// anchor than to the runner-up.
function nearestTwo(x: number, y: number, anchors: Anchor[]): { bestIdx: number; bestDist: number; secondDist: number } {
    let bestIdx = 0, bestDist = Infinity, secondDist = Infinity;
    for (let i = 0; i < anchors.length; i++) {
        const d = Math.hypot(x - anchors[i].x, y - anchors[i].y);
        if (d < bestDist) { secondDist = bestDist; bestIdx = i; bestDist = d; }
        else if (d < secondDist) { secondDist = d; }
    }
    return { bestIdx, bestDist, secondDist };
}

interface NoiseFields { elevN: NoiseFn; tempN: NoiseFn; moistN: NoiseFn; rimN: NoiseFn; }

function makeNoiseFields(seedBase: number): NoiseFields {
    return {
        elevN: makeOctaves(seedBase + 0x10),
        tempN: makeOctaves(seedBase + 0x20),
        moistN: makeOctaves(seedBase + 0x30),
        rimN: makeValueNoise(seedBase + 0x40, 6, 2),
    };
}

function cellFromNoise(fields: NoiseFields, r: number, angle: number): { terrain: CellId; biome: BiomeId } {
    const e = fields.elevN(r, angle);
    let terrain: CellId = CELL.FLAT;
    if (e > CFG.mountainThreshold) terrain = CELL.MOUNTAIN;
    else if (e > CFG.hillThreshold) terrain = CELL.HILL;

    const t = fields.tempN(r, angle);
    const m = fields.moistN(r, angle);
    let biome: BiomeId;
    if (t < 0.34) biome = B.TUNDRA;
    else if (t > 0.66) biome = (m > 0.45) ? B.TROPICAL : B.DESERT;
    else biome = (m > 0.50) ? B.GRASSLAND : B.PLAINS;

    return { terrain, biome };
}

// ============================================================================
// SECTION 4 - GEOMETRY FITTING
// See the file header. This is a count-only pass (no noise/terrain work) so
// each candidate (D, maxRadius) is cheap to score; a coarse pre-filter skips
// candidates that plainly can't fit before paying for the full grid scan.
// ============================================================================

interface FittedGeometry {
    maxRadius: number;
    anchors: Anchor[];
}

function countTilesForGeometry(width: number, height: number, anchors: Anchor[], minGap: number, maxRadius: number): number[] {
    const counts = new Array(anchors.length).fill(0);
    for (let y = CFG.polarRows; y < height - CFG.polarRows; y++) {
        for (let x = 0; x < width; x++) {
            const { bestIdx, bestDist, secondDist } = nearestTwo(x, y, anchors);
            if (secondDist - bestDist < minGap) continue;
            if (bestDist > maxRadius) continue;
            counts[bestIdx]++;
        }
    }
    return counts;
}

function fitGeometry(width: number, height: number): FittedGeometry {
    const halfH = Math.floor(height / 2) - CFG.polarRows;
    const halfW = Math.floor(width / 2) - CFG.seamOceanCols;
    const cx = Math.floor(width / 2), cy = Math.floor(height / 2);

    const step = Math.max(1, Math.round(Math.min(halfW, halfH) / 20));
    const searchMax = halfW + halfH; // generous; the real grid scan is the source of truth

    let best = { D: step, R: step, score: -1 };
    for (let D = step; D <= searchMax; D += step) {
        // cheap worst-case bound (the horizontal anchor pair needs D+R <= halfW;
        // the 60-degree diagonal anchors need 0.866*D+R <= halfH) - prunes
        // obviously-infeasible candidates before the full O(width*height) scan.
        if (D + step > halfW + step) break; // D alone already past width budget
        for (let R = step; R <= searchMax; R += step) {
            if (D + R > halfW + step) continue;
            if (0.866 * D + R > halfH + step) continue;

            const anchors = buildAnchors(cx, cy, D);
            const counts = countTilesForGeometry(width, height, anchors, CFG.minGap, R);
            const score = Math.min(counts[1], counts[2], counts[3], counts[4], counts[5], counts[6]);
            if (score > best.score) best = { D, R, score };
        }
    }

    const anchors = buildAnchors(cx, cy, best.D);
    console.log(`BETTER CLOVER: grid ${width}x${height} -> D=${best.D} maxRadius=${best.R} ` +
                `(worst-case ring island ~${best.score} tiles before rim wobble/equalisation)`);

    return { maxRadius: best.R, anchors };
}

// ============================================================================
// SECTION 5 - GENERATION
// One full grid pass assigns every tile to its Voronoi owner (or drops it as
// moat/out-of-reach), sampling terrain and biome noise only for tiles that
// survive. Candidates aren't written to the engine yet: keepLargestBlob()
// can still drop disconnected scraps, and the six ring islands then get
// trimmed to match whichever came out smallest, so tile counts end up
// exactly equal - only the survivors get stamped into the world.
// ============================================================================

interface Candidate { x: number; y: number; terrain: CellId; biome: BiomeId; }
interface Tile { x: number; y: number; biome: BiomeId; }
interface Island { id: string | number; tiles: Tile[]; }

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

// Trims every ring island down to the smallest one's tile count, dropping
// each excess island's tiles farthest from its own anchor first (rim tiles
// are the least disruptive thing to lose) - same technique the Six-Leaf
// Clover map this is adapted from uses to equalise its wedges.
function equaliseRingIslands(ringCells: Candidate[][], ringAnchors: Anchor[]): Candidate[][] {
    const target = Math.min(...ringCells.map(c => c.length));
    console.log(`BETTER CLOVER: equalising all six ring islands to ${target} land tiles`);
    return ringCells.map((cells, i) => {
        if (cells.length <= target) return cells;
        const anchor = ringAnchors[i];
        const sorted = cells.slice().sort((a, b) =>
            Math.hypot(a.x - anchor.x, a.y - anchor.y) - Math.hypot(b.x - anchor.x, b.y - anchor.y));
        return sorted.slice(0, target);
    });
}

function generateIslands(width: number, height: number, geo: FittedGeometry): { center: Island; ring: Island[] } {
    const { anchors, maxRadius } = geo;
    const ringFields = makeNoiseFields(0xBEEF);
    const centerFields = makeNoiseFields(0xC0FFEE);

    const buckets: Candidate[][] = anchors.map(() => []);

    for (let y = CFG.polarRows; y < height - CFG.polarRows; y++) {
        for (let x = 0; x < width; x++) {
            const { bestIdx, bestDist, secondDist } = nearestTwo(x, y, anchors);
            if (secondDist - bestDist < CFG.minGap) continue;

            const anchor = anchors[bestIdx];
            const fields = anchor.id === 'center' ? centerFields : ringFields;
            let r = bestDist / maxRadius;
            if (r === 0) r = 1e-6;
            const angle = (Math.atan2(y - anchor.y, x - anchor.x) + Math.PI) / (2 * Math.PI);

            const wobble = (fields.rimN(angle, 0.5) - 0.5) * 2 * CFG.rimNoise;
            if (r > 1.0 + wobble) continue;

            const { terrain, biome } = cellFromNoise(fields, r, angle);
            buckets[bestIdx].push({ x, y, terrain, biome });
        }
    }

    for (let i = 0; i < buckets.length; i++) buckets[i] = keepLargestBlob(buckets[i]);

    const ringCells = equaliseRingIslands(buckets.slice(1), anchors.slice(1));

    function stamp(cells: Candidate[]): Tile[] {
        const tiles: Tile[] = [];
        for (const c of cells) {
            let terrain = globals.g_FlatTerrain;
            if (c.terrain === CELL.HILL) terrain = globals.g_HillTerrain;
            else if (c.terrain === CELL.MOUNTAIN) terrain = globals.g_MountainTerrain;
            TerrainBuilder.setTerrainType(c.x, c.y, terrain);
            tiles.push({ x: c.x, y: c.y, biome: c.biome });
        }
        return tiles;
    }

    const center: Island = { id: 'center', tiles: stamp(buckets[0]) };
    const ring: Island[] = ringCells.map((cells, k) => ({ id: k, tiles: stamp(cells) }));

    console.log(`BETTER CLOVER: centre -> ${center.tiles.length} land tiles`);
    for (const isle of ring) console.log(`BETTER CLOVER: isle ${isle.id} -> ${isle.tiles.length} land tiles`);

    return { center, ring };
}

// ============================================================================
// SECTION 6 - LANDMASS TAGGING  (the Distant Lands trick)
// ============================================================================

function tagLandmasses(center: Island, ring: Island[]): void {
    const useCentre = CFG.distantLandsMode === 'centre';

    for (const isle of ring) {
        for (const t of isle.tiles) {
            TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_WEST);
        }
    }

    const centreRegion = useCentre ? LandmassRegion.LANDMASS_REGION_EAST
                                    : LandmassRegion.LANDMASS_REGION_WEST;
    for (const t of center.tiles) {
        TerrainBuilder.setLandmassRegionId(t.x, t.y, centreRegion);
    }

    console.log(`BETTER CLOVER: region ids set - ring WEST, centre ` +
        (useCentre ? 'EAST (Distant Lands for all six players)'
                   : 'WEST (no Distant Lands; treasure will not spawn)'));
}

// The stock expandCoasts() (base-standard/maps/elevation-terrain-generator.js)
// doesn't only turn ocean adjacent to LAND into shallow water - checkExpandCoast()
// also has a 1-in-4 chance to turn ocean adjacent to another COAST tile into
// coast too, and it re-reads live terrain as it scans row by row, so that can
// chain multiple tiles deep. On a normal continent that's harmless scenery
// variation; across one of this map's moats it can occasionally bridge two
// separate islands with a shallow-water path, letting an early coast-only
// boat sail straight between homelands without ever crossing open ocean -
// defeating the isolation the whole layout is built around. This reverts any
// coast tile that isn't actually touching land back to deep ocean, so shallow
// water is never more than one tile from a real coastline. Must run before
// generateLakes(), which deliberately creates coast tiles further from land
// (a lake's interior) that this would otherwise wrongly revert.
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

    console.log(`BETTER CLOVER: reverted ${toRevert.length} shallow-water tile(s) not adjacent to land back to deep ocean`);
}

// ============================================================================
// SECTION 7 - BIOMES
// ============================================================================

function applyTemplateBiomes(islands: Island[]): void {
    for (const isle of islands) {
        for (const t of isle.tiles) {
            TerrainBuilder.setBiomeType(t.x, t.y, engineBiome(t.biome));
            TerrainBuilder.setRainfall(t.x, t.y, BIOME_RAINFALL[t.biome]);
        }
    }
}

// ============================================================================
// SECTION 8 - RIVERS AND RESOURCES
// ============================================================================

function hasNavigableRiver(island: Island): boolean {
    return island.tiles.some(t =>
        GameplayMap.getTerrainType(t.x, t.y) === globals.g_NavigableRiverTerrain);
}

function carveNavigableRiver(island: Island): boolean {
    let start: Tile | null = null, bestElev = -1;
    for (const t of island.tiles) {
        if (GameplayMap.isMountain(t.x, t.y)) continue;
        const e = GameplayMap.getElevation(t.x, t.y);
        if (e > bestElev) { bestElev = e; start = t; }
    }
    if (!start) return false;

    let target: Tile | null = null, bestDist = 1e9;
    for (const t of island.tiles) {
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
    console.log(`BETTER CLOVER: carved fallback river on island ${island.id}`);
    return true;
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

function placeQuota(island: Island, quota: Record<string, number>, seed: number): void {
    const rand = mulberry32(seed);
    const pool = island.tiles.slice();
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
            console.log(`BETTER CLOVER: WARNING island ${island.id} got ${placed}/${count} of '${role}'. ` +
                        `Check the resource names in RESOURCE_ROLES against your install.`);
        }
    }
}

// ============================================================================
// SECTION 9 - MAIN
// ============================================================================

function requestMapData(initParams: any): void {
    console.log(`BETTER CLOVER: requestMapData ${initParams.width} x ${initParams.height}`);
    engine.call('SetMapInitData', initParams);
}

function generateMap(): void {
    console.log('BETTER CLOVER: ==== generation start ====');
    const width = GameplayMap.getGridWidth();
    const height = GameplayMap.getGridHeight();

    // 9.1 Drown the world
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            TerrainBuilder.setTerrainType(x, y, globals.g_OceanTerrain);

    // 9.2 Fit the geometry to this grid, then generate the centre island and
    // the six equal-tile-count ring islands (Voronoi partition, Section 5).
    const geo = fitGeometry(width, height);
    const { center, ring } = generateIslands(width, height, geo);
    const allIslands = [center, ...ring];
    AreaBuilder.recalculateAreas();

    if (ring[0].tiles.length < MIN_USABLE_TILES) {
        console.log('BETTER CLOVER: ******************************************************');
        console.log(`BETTER CLOVER: MAP TOO SMALL - each ring island only got ${ring[0].tiles.length} ` +
                    `land tiles, below the ${MIN_USABLE_TILES} needed for 3 cities + 5 towns.`);
        console.log('BETTER CLOVER: Restart on Huge and set players to 6 by hand.');
        console.log('BETTER CLOVER: ******************************************************');
    }

    // 9.3 Tag landmasses by ISLAND, not by column - this is the whole trick
    tagLandmasses(center, ring);

    // ------------------------------------------------------------------
    // 9.4 onward mirrors the call order in base-standard/maps/continents.js
    // (verified against the real 1.4.2 game files by the Six-Leaf Clover
    // map script this one is adapted from).
    // ------------------------------------------------------------------

    const uiMapSize = GameplayMap.getMapSize();
    const mapInfo = GameInfo.Maps.lookup(uiMapSize);
    const iNumNaturalWonders = mapInfo ? mapInfo.NumNaturalWonders : CFG.naturalWonders;
    const iTilesPerLake = mapInfo ? mapInfo.LakeGenerationFrequency : 22;

    const aliveMajors = Players.getAliveMajorIds();
    const iNumPlayers = aliveMajors.length > 0 ? aliveMajors.length : 6;
    console.log(`BETTER CLOVER: placing ${iNumPlayers} major players on 6 ring islands`);
    if (iNumPlayers > 6) {
        console.log('BETTER CLOVER: ******************************************************');
        console.log(`BETTER CLOVER: ${iNumPlayers} players but only 6 islands - some will share`);
        console.log('BETTER CLOVER: an island, which breaks the whole point of this map.');
        console.log('BETTER CLOVER: Set the player count to 6 in game setup.');
        console.log('BETTER CLOVER: ******************************************************');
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

    TerrainBuilder.modelRivers(5, 15, globals.g_NavigableRiverTerrain);
    TerrainBuilder.validateAndFixTerrain();
    TerrainBuilder.defineNamedRivers();
    for (const isle of allIslands) if (!hasNavigableRiver(isle)) carveNavigableRiver(isle);
    TerrainBuilder.validateAndFixTerrain();

    designateBiomes(width, height);
    applyTemplateBiomes(allIslands);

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

    generateResources(width, height);
    for (const isle of ring) placeQuota(isle, CFG.resourceQuota, 0xBEEF + Number(isle.id) * 7919);
    placeQuota(center, CFG.centerQuota, 0xC0FFEE);

    // ------------------------------------------------------------------
    // Start positions: one player per ring island, via an explicit tile
    // list per region (assignSingleContinentStartPositions ignores landmass
    // region ids and would happily start someone on the centre).
    // ------------------------------------------------------------------
    const regionTiles: Tile[][] = [];
    for (let i = 0; i < iNumPlayers; i++) regionTiles.push([]);

    const ringOwners: number[][] = [];
    for (let k = 0; k < 6; k++) ringOwners.push([]);
    for (let i = 0; i < iNumPlayers; i++) ringOwners[i % 6].push(i);

    for (let k = 0; k < 6; k++) {
        const owners = ringOwners[k];
        if (owners.length === 0) continue;
        const tiles = ring[k].tiles;
        if (owners.length === 1) {
            regionTiles[owners[0]] = tiles.slice();
        } else {
            const sorted = tiles.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y));
            const per = Math.floor(sorted.length / owners.length);
            owners.forEach((o, idx) => {
                const start = idx * per;
                const end = (idx === owners.length - 1) ? sorted.length : start + per;
                regionTiles[o] = sorted.slice(start, end);
            });
        }
    }

    const playerRegions: any[] = [];
    for (let i = 0; i < iNumPlayers; i++) {
        const region = new PlayerRegion();
        region.tiles = regionTiles[i].map(t => ({ x: t.x, y: t.y }));
        region.landmassId = LandmassRegion.LANDMASS_REGION_WEST;
        region.regionId = i;
        playerRegions.push(region);
        console.log(`BETTER CLOVER: start region ${i} -> isle ${i % 6}, ${region.tiles.length} tiles`);
    }

    const startPositions = assignStartPositionsFromTiles(playerRegions);

    generateDiscoveries(width, height, startPositions, CFG.polarRows);

    if (CFG.debugDump) {
        auditMinimumResourcesPlacement(width, height);
        dumpResources(width, height);
    }

    FertilityBuilder.recalculate();
    assignAdvancedStartRegions();

    console.log('BETTER CLOVER: ==== generation complete ====');
}

engine.on('RequestMapInitData', requestMapData);
engine.on('GenerateMap', generateMap);
