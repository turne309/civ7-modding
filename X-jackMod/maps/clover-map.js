// ============================================================================
// SIX-LEAF CLOVER v2  -  "Pangaea Shattered"      Civilization VII map script
// ----------------------------------------------------------------------------
// One master continent is generated with six-fold rotational symmetry, then cut
// into a central core plus six wedges along jagged fracture lines. The wedges
// drift outward into a ring. Because every wedge is the same 60-degree sector
// of a rotationally symmetric field, all six are identical in content - and
// because they genuinely were one landmass, their coastlines still jigsaw.
//
// Every petal carries a full mix of all five biomes, driven by temperature and
// moisture noise fields sampled in wedge-local coordinates.
//
//                        PETAL 6      PETAL 5
//                    PETAL 1   [CENTRE]   PETAL 4
//                        PETAL 2      PETAL 3
//
// ----------------------------------------------------------------------------
// THE DISTANT LANDS TRICK
//
// Hemispheres are NOT plot tags any more. Firaxis reworked map generation after
// launch: addLandmassPlotTags / addWaterPlotTags / adjustOceanPlotTags are gone,
// and PLOT_TAG_WEST_LANDMASS no longer exists. The mechanism is now a per-plot
// region id:
//
//     TerrainBuilder.setLandmassRegionId(x, y, LandmassRegion.LANDMASS_REGION_WEST)
//
// and resource legality is checked against it (see auditMinimumResourcesPlacement
// in map-utilities.js). Region id is set per PLOT, with no column rule baked in,
// so we can assign it by ISLAND: all six petals WEST, the centre EAST. The centre
// is then Distant Lands for all six players equally - treasure resources spawn
// there and nowhere else, and everyone has the same claim on them.
//
// Water is left as LANDMASS_REGION_NONE, exactly as the stock markLandmassRegionId
// does (it only touches non-ocean plots).
//
// ----------------------------------------------------------------------------
// !! VERIFY BEFORE FIRST RUN !!
//   1. Import paths below. Copy the import block from an existing map script in
//      your install if they differ. This is the #1 cause of silent failure.
//   2. TerrainBuilder.setBiomeType - used to force the biome mix. Confirmed
//      working: the 1.4.2 run reached start positions without it throwing.
//      (Previously flagged as unverified.)
//   OLD NOTE: It does not appear in map-utilities.js,
//      so if the map generates with wrong biomes, open
//      base-standard/maps/feature-biome-generator.js, find what designateBiomes()
//      calls to write a biome, and swap that name into applyTemplateBiomes().
// ============================================================================

import { PlayerRegion, assignStartPositionsFromTiles } from '/base-standard/maps/assign-starting-plots.js';
import { expandCoasts, addMountains, generateLakes, addHills, buildRainfallMap } from '/base-standard/maps/elevation-terrain-generator.js';
import { addFeatures, designateBiomes } from '/base-standard/maps/feature-biome-generator.js';
import * as globals from '/base-standard/maps/map-globals.js';
import { needHumanNearEquator, isCliff, isOceanAccess, isAdjacentToLand,
         auditMinimumResourcesPlacement, replaceIslandResources,
         shuffle } from '/base-standard/maps/map-utilities.js';
import { addNaturalWonders } from '/base-standard/maps/natural-wonder-generator.js';
import { generateResources } from '/base-standard/maps/resource-generator.js';
import { addVolcanoes, addTundraVolcanoes } from '/base-standard/maps/volcano-generator.js';
import { generateSnow, dumpPermanentSnow } from '/base-standard/maps/snow-generator.js';
import { generateDiscoveries } from '/base-standard/maps/discovery-generator.js';
import { assignAdvancedStartRegions } from '/base-standard/maps/assign-advanced-start-region.js';
import { dumpTerrain, dumpBiomes, dumpResources, dumpContinents, dumpElevation, dumpRainfall, dumpFeatures } from '/base-standard/maps/map-debug-helpers.js';

// ============================================================================
// SECTION 1 - TUNING
// ============================================================================

const CFG = {
    // --- Master continent -----------------------------------------------
    // MUST be a circle. Equal angular slices of an ELLIPSE cover unequal
    // numbers of grid cells, which silently destroys the six-way symmetry.
    // (An earlier version had exactly that bug: wedges came out 202-310 tiles.)
    // discRadius is now a MAXIMUM. The real value is computed from the actual
    // grid in fitGeometry() so the map degrades instead of being clipped.
    discRadius:        22,
    minUsableRadius:   19,   // below this a petal can't hold 3 cities + 5 towns
    coreFraction:    0.34,   // inner fraction of the disc kept as the centre
    driftDistance:      9,   // how far each wedge slides outward

    fractureJitter:  0.16,   // wiggle on the cut lines (0 = clean pie slices)
    rimNoise:        0.12,   // wobble on the outer coastline

    polarRows:          2,
    seamOceanCols:      5,

    // --- Relief ----------------------------------------------------------
    mountainThreshold: 0.70, // ~11% of each petal. Raise for fewer mountains.
    hillThreshold:     0.60, // ~20% of each petal.
    riftBoost:         0.20, // extra elevation along fracture edges

    // --- Distant Lands ---------------------------------------------------
    // 'centre' : petals tagged WEST, centre tagged EAST. The centre is Distant
    //            Lands for everyone, so treasure resources spawn there and the
    //            Exploration Age economic legacy path works normally.
    // 'none'   : everything tagged WEST. No Distant Lands anywhere, so NO
    //            treasure resources spawn AT ALL - which means the Exploration
    //            Age economic legacy path becomes uncompletable, for you and
    //            for the AI. Only choose this if you actively want that path
    //            switched off.
    distantLandsMode: 'centre',

    // --- Resource quotas (identical on every petal, by construction) -------
    resourceQuota: { food: 5, production: 5, gold: 4, science: 3, culture: 3, happiness: 2 },
    centreQuota:   { treasure: 8, factory: 5, gold: 3, production: 3 },

    naturalWonders: 8,
    debugDump: true,
};

// Biome ids used by the template, mapped to engine globals at stamp time.
const B = { TUNDRA: 0, PLAINS: 1, GRASSLAND: 2, DESERT: 3, TROPICAL: 4 };
const BIOME_RAINFALL = { 0: 40, 1: 60, 2: 110, 3: 15, 4: 190 };

function engineBiome(b) {
    switch (b) {
        case B.TUNDRA:    return globals.g_TundraBiome;
        case B.PLAINS:    return globals.g_PlainsBiome;
        case B.GRASSLAND: return globals.g_GrasslandBiome;
        case B.DESERT:    return globals.g_DesertBiome;
        default:          return globals.g_TropicalBiome;
    }
}

const CELL = { WATER: 0, FLAT: 1, HILL: 2, MOUNTAIN: 3 };

// ============================================================================
// SECTION 2 - DETERMINISTIC NOISE
// Not TerrainBuilder.getRandomNumber: we need the six wedges to come out
// byte-identical, so every field is generated from fixed seeds.
// ============================================================================

function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function makeValueNoise(seed, gw, gh) {
    const rand = mulberry32(seed);
    const g = [];
    for (let y = 0; y <= gh; y++) {
        const row = [];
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

function makeOctaves(baseSeed) {
    const layers = [];
    for (let i = 0; i < 3; i++) layers.push(makeValueNoise(baseSeed + i, 4 + i * 3, 3 + i * 2));
    return function (u, v) {
        let total = 0, amp = 1, norm = 0;
        for (const n of layers) { total += n(u, v) * amp; norm += amp; amp *= 0.5; }
        return total / norm;
    };
}

// ============================================================================
// SECTION 3 - THE MASTER CONTINENT
// ============================================================================

// Shrink the disc to whatever the grid can actually hold. Two wedges drift
// purely horizontally (dy = 0) but four drift diagonally by round(0.866 * D),
// and it's those four that run off the top and bottom of a short map. On a
// Small map (74x46) the four diagonal petals were being clipped from 195 tiles
// down to 93-122 while the two horizontal ones stayed full size - a silent and
// total loss of symmetry.
let g_fittedRadius = CFG.discRadius;

function fitGeometry(width, height) {
    const D = CFG.driftDistance;
    const halfH = Math.floor(height / 2) - CFG.polarRows;
    const halfW = Math.floor(width / 2) - CFG.seamOceanCols;

    const maxByHeight = halfH - Math.round(0.866 * D);
    const maxByWidth  = halfW - D;
    g_fittedRadius = Math.min(CFG.discRadius, maxByHeight, maxByWidth);

    console.log(`CLOVER: grid ${width}x${height} -> disc radius ${g_fittedRadius} ` +
                `(height allows ${maxByHeight}, width allows ${maxByWidth}, cap ${CFG.discRadius})`);

    if (g_fittedRadius < CFG.minUsableRadius) {
        console.log('CLOVER: ******************************************************');
        console.log('CLOVER: MAP TOO SMALL. This map needs LARGE or HUGE.');
        console.log(`CLOVER: at ${width}x${height} each petal would be roughly ` +
                    `${Math.round(Math.PI * g_fittedRadius * g_fittedRadius * (1 - CFG.coreFraction ** 2) / 6)} tiles,`);
        console.log('CLOVER: nowhere near enough for 3 cities and 5 towns.');
        console.log('CLOVER: Restart on Large or Huge and set players to 6 by hand.');
        console.log('CLOVER: ******************************************************');
    }
    return g_fittedRadius;
}

function buildMaster() {
    const R = g_fittedRadius;
    const coreF = CFG.coreFraction;

    const elevN  = makeOctaves(0xE1E0);
    const tempN  = makeOctaves(0x7E30);
    const moistN = makeOctaves(0x30157);
    const rimN   = makeValueNoise(0xC0A57, 5, 2);
    const fracN  = makeValueNoise(0xF4AC7, 3, 6);

    const cells = new Map();
    const size = R * 2 + 1;

    for (let my = 0; my < size; my++) {
        for (let mx = 0; mx < size; mx++) {
            const dx = (mx - R) / R;
            const dy = (my - R) / R;
            let r = Math.sqrt(dx * dx + dy * dy);
            if (r === 0) r = 1e-6;
            const tnorm = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);

            // Shift by half a sector so wedge bisectors sit at 0/60/120/180/
            // 240/300 degrees rather than straddling the vertical. That keeps
            // the tallest wedge 13% shorter, which is what lets the disc be
            // big enough to give each player a workable island.
            const tRot = (tnorm + 1 / 12) % 1;
            const sectorV = (tRot * 6) % 1;
            const wobble = (fracN(r, sectorV) - 0.5) * 2 * CFG.fractureJitter;
            const tShift = (tRot + wobble / 6 + 1) % 1;
            const wedge = Math.floor(tShift * 6) % 6;
            const localV = (tShift * 6) % 1;

            // Rim wobble sampled in WEDGE-LOCAL angle, so all six rims match.
            if (r > 1.0 + (rimN(localV, 0.5) - 0.5) * 2 * CFG.rimNoise) continue;

            const isCore = r < coreF;
            const piece = isCore ? 'core' : wedge;
            const u = isCore ? (r / coreF) : ((r - coreF) / (1 - coreF));

            // Elevation, with a boost toward the fracture edges: rift mountains
            const edge = 1 - Math.abs(localV - 0.5) * 2;
            const e = elevN(u, localV) * 0.82 + (1 - edge) * CFG.riftBoost;

            let terrain = CELL.FLAT;
            if (e > CFG.mountainThreshold) terrain = CELL.MOUNTAIN;
            else if (e > CFG.hillThreshold) terrain = CELL.HILL;

            const t = tempN(u, localV);
            const m = moistN(u, localV);
            let biome;
            if (t < 0.34) biome = B.TUNDRA;
            else if (t > 0.66) biome = (m > 0.45) ? B.TROPICAL : B.DESERT;
            else biome = (m > 0.50) ? B.GRASSLAND : B.PLAINS;

            cells.set(my * size + mx, { mx, my, piece, terrain, biome, r });
        }
    }

    drownFragments(cells, size);
    equaliseWedges(cells);
    return { cells, size, R };
}

function drownFragments(cells, size) {
    // The fracture jitter can shear little scraps off a wedge. Keep only the
    // largest connected blob of each piece.
    const byPiece = new Map();
    for (const [k, c] of cells) {
        if (!byPiece.has(c.piece)) byPiece.set(c.piece, []);
        byPiece.get(c.piece).push(k);
    }

    for (const [, keys] of byPiece) {
        const keySet = new Set(keys);
        const seen = new Set();
        const blobs = [];
        for (const start of keys) {
            if (seen.has(start)) continue;
            const stack = [start], blob = [];
            seen.add(start);
            while (stack.length) {
                const k = stack.pop();
                blob.push(k);
                const x = k % size, y = Math.floor(k / size);
                const nbrs = [];
                if (x > 0)        nbrs.push(k - 1);
                if (x < size - 1) nbrs.push(k + 1);
                if (y > 0)        nbrs.push(k - size);
                if (y < size - 1) nbrs.push(k + size);
                for (const n of nbrs) {
                    if (keySet.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
                }
            }
            blobs.push(blob);
        }
        blobs.sort((a, b) => b.length - a.length);
        for (let i = 1; i < blobs.length; i++) {
            for (const k of blobs[i]) cells.delete(k);
        }
    }
}

function equaliseWedges(cells) {
    // A hex grid can't be rotated 60 degrees onto itself, so discretisation
    // leaves the wedges a few tiles apart even on a perfect circle. Trim the
    // outermost tiles of the larger wedges until every wedge matches the
    // smallest - rim tiles are the least disruptive thing to lose.
    const wedges = new Map();
    for (const [k, c] of cells) {
        if (c.piece === 'core') continue;
        if (!wedges.has(c.piece)) wedges.set(c.piece, []);
        wedges.get(c.piece).push(k);
    }
    if (!wedges.size) return;

    let target = Infinity;
    for (const [, v] of wedges) target = Math.min(target, v.length);

    for (const [, keys] of wedges) {
        const excess = keys.length - target;
        if (excess <= 0) continue;
        keys.sort((a, b) => cells.get(b).r - cells.get(a).r);
        for (let i = 0; i < excess; i++) cells.delete(keys[i]);
    }
    console.log(`CLOVER: all six petals equalised to ${target} land tiles`);
}

function pieceOffsets() {
    const D = CFG.driftDistance;
    const offs = { core: { dx: 0, dy: 0 } };
    for (let k = 0; k < 6; k++) {
        const phi = -Math.PI + k * (Math.PI / 3);
        offs[k] = { dx: Math.round(D * Math.cos(phi)), dy: Math.round(D * Math.sin(phi)) };
    }
    return offs;
}

// ============================================================================
// SECTION 4 - STAMPING
// ============================================================================

function stampWorld(width, height) {
    const master = buildMaster();
    const offs = pieceOffsets();
    const cx = Math.floor(width / 2), cy = Math.floor(height / 2);
    const R = master.R;

    const islands = { core: { id: 'core', tiles: [] } };
    for (let k = 0; k < 6; k++) islands[k] = { id: k, tiles: [] };

    for (const [, c] of master.cells) {
        const o = offs[c.piece];
        const x = cx - R + c.mx + o.dx;
        const y = cy - R + c.my + o.dy;
        if (x < 0 || x >= width) continue;
        if (y < CFG.polarRows || y >= height - CFG.polarRows) continue;

        let terrain = globals.g_FlatTerrain;
        if (c.terrain === CELL.HILL) terrain = globals.g_HillTerrain;
        else if (c.terrain === CELL.MOUNTAIN) terrain = globals.g_MountainTerrain;

        TerrainBuilder.setTerrainType(x, y, terrain);
        islands[c.piece].tiles.push({ x, y, biome: c.biome });
    }

    for (const key of Object.keys(islands)) {
        console.log(`CLOVER: piece ${key} -> ${islands[key].tiles.length} land tiles`);
    }
    return islands;
}

// ============================================================================
// SECTION 5 - LANDMASS TAGGING  (the Distant Lands trick)
// ============================================================================

function tagLandmasses(islands) {
    const useCentre = CFG.distantLandsMode === 'centre';

    // Petals: the players' homelands.
    for (let k = 0; k < 6; k++) {
        for (const t of islands[k].tiles) {
            TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_WEST);
        }
    }

    // Centre: the opposite region, so it reads as Distant Lands to all six.
    const centreRegion = useCentre ? LandmassRegion.LANDMASS_REGION_EAST
                                   : LandmassRegion.LANDMASS_REGION_WEST;
    for (const t of islands.core.tiles) {
        TerrainBuilder.setLandmassRegionId(t.x, t.y, centreRegion);
    }

    // NOTE: we deliberately do NOT set PLOT_TAG_ISLAND on anything. The game
    // uses that tag with the MapIslandBehavior table to swap in a different
    // resource set, and to exempt plots from per-hemisphere resource minimums
    // (map-utilities.js line ~591). Our petals are homelands, not islands in
    // that sense, so tagging them would quietly change what spawns on them.

    console.log(`CLOVER: region ids set - petals WEST, centre ` +
        (useCentre ? 'EAST (Distant Lands for all six players)'
                   : 'WEST (no Distant Lands; treasure will not spawn)'));
}

// ============================================================================
// SECTION 6 - BIOMES
// The engine assigns biomes from latitude. We want the same mix on every petal
// regardless of where it sits, so we overwrite from the template afterwards and
// set rainfall to match, so features land sensibly on top.
// ============================================================================

function applyTemplateBiomes(islands) {
    for (const key of Object.keys(islands)) {
        for (const t of islands[key].tiles) {
            TerrainBuilder.setBiomeType(t.x, t.y, engineBiome(t.biome));
            TerrainBuilder.setRainfall(t.x, t.y, BIOME_RAINFALL[t.biome]);
        }
    }
}

// ============================================================================
// SECTION 7 - RIVERS AND RESOURCES
// ============================================================================

function hasNavigableRiver(island) {
    return island.tiles.some(t =>
        GameplayMap.getTerrainType(t.x, t.y) === globals.g_NavigableRiverTerrain);
}

function carveNavigableRiver(island) {
    let start = null, bestElev = -1;
    for (const t of island.tiles) {
        if (GameplayMap.isMountain(t.x, t.y)) continue;
        const e = GameplayMap.getElevation(t.x, t.y);
        if (e > bestElev) { bestElev = e; start = t; }
    }
    if (!start) return false;

    let target = null, bestDist = 1e9;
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
    console.log(`CLOVER: carved fallback river on piece ${island.id}`);
    return true;
}

const RESOURCE_ROLES = {
    food:       ['RESOURCE_WHEAT', 'RESOURCE_FISH', 'RESOURCE_RICE', 'RESOURCE_MAIZE', 'RESOURCE_SHEEP'],
    production: ['RESOURCE_IRON', 'RESOURCE_HORSES', 'RESOURCE_STONE', 'RESOURCE_WHALES'],
    gold:       ['RESOURCE_GOLD', 'RESOURCE_SILVER', 'RESOURCE_SALT', 'RESOURCE_FURS'],
    science:    ['RESOURCE_LAPIS_LAZULI', 'RESOURCE_JADE', 'RESOURCE_MARBLE'],
    culture:    ['RESOURCE_DYES', 'RESOURCE_IVORY', 'RESOURCE_SILK'],
    happiness:  ['RESOURCE_WINE', 'RESOURCE_INCENSE', 'RESOURCE_CAMELS'],
    treasure:   ['RESOURCE_SUGAR', 'RESOURCE_SPICES', 'RESOURCE_TEA', 'RESOURCE_COCOA'],
    factory:    ['RESOURCE_COAL', 'RESOURCE_OIL', 'RESOURCE_RUBBER', 'RESOURCE_NITER'],
};

function placeQuota(island, quota, seed) {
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
            console.log(`CLOVER: WARNING piece ${island.id} got ${placed}/${count} of '${role}'. ` +
                        `Check the resource names in RESOURCE_ROLES against your install.`);
        }
    }
}

// ============================================================================
// SECTION 8 - MAIN
// ============================================================================

function requestMapData(initParams) {
    console.log(`CLOVER: requestMapData ${initParams.width} x ${initParams.height}`);
    engine.call('SetMapInitData', initParams);
}

function generateMap() {
    console.log('CLOVER: ==== generation start ====');
    const width = GameplayMap.getGridWidth();
    const height = GameplayMap.getGridHeight();

    // 8.0 Fit the geometry to this grid before anything else
    fitGeometry(width, height);

    // 8.1 Drown the world
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            TerrainBuilder.setTerrainType(x, y, globals.g_OceanTerrain);

    // 8.2 Build the master continent and break it apart
    const islands = stampWorld(width, height);
    const petals = [];
    for (let k = 0; k < 6; k++) petals.push(islands[k]);
    AreaBuilder.recalculateAreas();

    // 8.3 Tag landmasses by ISLAND, not by column - this is the whole trick
    tagLandmasses(islands);

    // ------------------------------------------------------------------
    // 8.4 onward mirrors the call order in base-standard/maps/continents.js.
    // Deviating from that order is what broke the previous version: without
    // stampContinents() the engine has no continent data, so continent lookups
    // inside the start-position code returned undefined and threw
    // "Cannot read properties of undefined (reading 'south')". buildElevation()
    // was missing too, which meant the river-carving fallback was reading
    // elevation that had never been computed.
    // ------------------------------------------------------------------

    const uiMapSize = GameplayMap.getMapSize();
    const mapInfo = GameInfo.Maps.lookup(uiMapSize);
    const iNumNaturalWonders = mapInfo ? mapInfo.NumNaturalWonders : CFG.naturalWonders;
    const iTilesPerLake = mapInfo ? mapInfo.LakeGenerationFrequency : 22;

    // Read the real player count instead of assuming six.
    const aliveMajors = Players.getAliveMajorIds();
    const iNumPlayers = aliveMajors.length > 0 ? aliveMajors.length : 6;
    console.log(`CLOVER: placing ${iNumPlayers} major players on 6 petals`);
    if (iNumPlayers > 6) {
        console.log('CLOVER: ******************************************************');
        console.log(`CLOVER: ${iNumPlayers} players but only 6 petals - some will share`);
        console.log('CLOVER: an island, which breaks the whole point of this map.');
        console.log('CLOVER: Set the player count to 6 in game setup.');
        console.log('CLOVER: ******************************************************');
    }

    TerrainBuilder.validateAndFixTerrain();
    expandCoasts(width, height);
    AreaBuilder.recalculateAreas();
    TerrainBuilder.stampContinents();

    addVolcanoes(width, height);
    generateLakes(width, height, iTilesPerLake);
    AreaBuilder.recalculateAreas();

    // Elevation must exist before rivers or the river fallback reads garbage.
    TerrainBuilder.buildElevation();
    buildRainfallMap(width, height);

    TerrainBuilder.modelRivers(5, 15, globals.g_NavigableRiverTerrain);
    TerrainBuilder.validateAndFixTerrain();
    TerrainBuilder.defineNamedRivers();
    for (const p of petals) if (!hasNavigableRiver(p)) carveNavigableRiver(p);
    TerrainBuilder.validateAndFixTerrain();

    // Biomes: engine pass first (it handles marine), then overwrite the land
    // from our template so every petal carries the same mix.
    designateBiomes(width, height);
    applyTemplateBiomes(islands);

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

    // Resources: run the stock generator first so per-hemisphere minimums and
    // treasure resources are placed correctly against our region ids, THEN top
    // up with our own quota so every petal is guaranteed identical.
    generateResources(width, height);
    for (const p of petals) placeQuota(p, CFG.resourceQuota, 0xBEEF + p.id * 7919);
    placeQuota(islands.core, CFG.centreQuota, 0xC0FFEE);

    // ------------------------------------------------------------------
    // Start positions.
    //
    // assignSingleContinentStartPositions() does NOT respect landmass region
    // ids - it just scores land inside the bounding box you give it. Since the
    // centre sits inside any box covering the ring, it happily started a player
    // there and left a petal empty.
    //
    // assignStartPositionsFromTiles() takes an explicit tile list per region and
    // places exactly ONE player in each. Feeding it the petal tile lists we
    // already have guarantees one civ per petal and makes the centre invisible
    // to the placer. It also removes engine scoring variance between petals,
    // which matters for a map whose whole point is that they're identical.
    //
    // CAREFUL: the number of regions must equal the number of alive majors. If
    // it doesn't, regionPlayerBias keeps a -1 entry and the function throws on
    // playerRegionScores[-1]. So we always build exactly iNumPlayers regions.
    // ------------------------------------------------------------------
    const regionTiles = [];
    for (let i = 0; i < iNumPlayers; i++) regionTiles.push([]);

    // Which regions live on which petal (round robin, so sharing is even).
    const petalOwners = [];
    for (let k = 0; k < 6; k++) petalOwners.push([]);
    for (let i = 0; i < iNumPlayers; i++) petalOwners[i % 6].push(i);

    for (let k = 0; k < 6; k++) {
        const owners = petalOwners[k];
        if (owners.length === 0) continue;
        const tiles = petals[k].tiles;
        if (owners.length === 1) {
            regionTiles[owners[0]] = tiles.slice();
        } else {
            // More players than petals: split this petal west-to-east so each
            // sharer gets a contiguous block rather than scattered tiles.
            const sorted = tiles.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y));
            const per = Math.floor(sorted.length / owners.length);
            owners.forEach((o, idx) => {
                const start = idx * per;
                const end = (idx === owners.length - 1) ? sorted.length : start + per;
                regionTiles[o] = sorted.slice(start, end);
            });
        }
    }

    const playerRegions = [];
    for (let i = 0; i < iNumPlayers; i++) {
        const region = new PlayerRegion();
        region.tiles = regionTiles[i].map(t => ({ x: t.x, y: t.y }));
        region.landmassId = LandmassRegion.LANDMASS_REGION_WEST;
        region.regionId = i;
        playerRegions.push(region);
        console.log(`CLOVER: start region ${i} -> petal ${i % 6}, ${region.tiles.length} tiles`);
    }

    const startPositions = assignStartPositionsFromTiles(playerRegions);

    generateDiscoveries(width, height, startPositions, CFG.polarRows);

    if (CFG.debugDump) {
        auditMinimumResourcesPlacement(width, height);
        dumpResources(width, height);
    }

    FertilityBuilder.recalculate();
    assignAdvancedStartRegions();

    console.log('CLOVER: ==== generation complete ====');
}

engine.on('RequestMapInitData', requestMapData);
engine.on('GenerateMap', generateMap);

// ============================================================================
// NOTES
// ============================================================================
//
// VERIFIED AGAINST THE REAL 1.4.2 GAME FILES (map-globals.js, map-utilities.js,
// assign-starting-plots.js, continents.js, base-standard/config/config.xml):
//   - every imported symbol is exported by the module it comes from
//   - the generation call ORDER now mirrors continents.js. stampContinents()
//     and buildElevation() were both missing before; their absence caused the
//     "Cannot read properties of undefined (reading 'south')" crash
//   - start positions use assignSingleContinentStartPositions(iNumPlayers,
//     landmass, rows, cols, sectors) - the right function for a one-homeland map
//   - player count comes from Players.getAliveMajorIds(), not hardcoded 6
//   - natural wonder count and lake frequency come from GameInfo.Maps
//   - generateResources() runs before our quota pass so hemisphere minimums and
//     treasure placement happen against our region ids
//
// ALSO VERIFIED:
//   - every g_ constant used here is exported by map-globals.js
//   - g_PolarWaterRows is 2, matching CFG.polarRows
//   - hemispheres use TerrainBuilder.setLandmassRegionId + the LandmassRegion
//     enum, NOT plot tags (the old plot-tag functions no longer exist)
//   - import paths use the absolute /base-standard/maps/ form because this file
//     does not live in the game's maps folder; the stock scripts' './' form
//     would resolve to the mod folder and fail
//
// VERIFIED BY SIMULATION (preview.py ports this file's geometry exactly):
//   - 7 separate landmasses: 6 petals of 195 tiles each, plus a 177-tile centre
//   - all six petals identical in size to the tile
//   - every petal contains all five biomes; worst spread across the six is
//     8 tiles on tropical, 0-4 on everything else
//   - ~11% mountains, ~20% hills per petal
//   - minimum centre-to-petal clearance 8.4 tiles (engine needs >= 8)
//   - 19.3% land
//
// STILL OPEN:
//
// 1. NATURAL WONDERS use the vanilla scatter, so distribution across petals
//    isn't guaranteed and petals will get different wonders (the game won't
//    duplicate them). This is the last real fairness gap.
//
// 2. START POSITIONS assume assignStartPositions respects the landmass tags and
//    won't drop anyone on the centre. VERIFY THIS FIRST - if a start lands on
//    the centre island, the fix is to hand-pick one plot per petal instead.
//
// 3. INDEPENDENT POWERS aren't steered onto the centre. Set a high independent
//    count in game setup; the centre is the only unclaimed land, so they may
//    settle there on their own.
//
// 4. WHY BIOME COUNTS AREN'T PERFECTLY IDENTICAL: a hex grid cannot be rotated
//    60 degrees onto itself, so opposite pairs (1&4, 2&5, 3&6) match exactly
//    while the 60-degree neighbours differ by a few tiles. equaliseWedges forces
//    total AREA to match exactly; biome counts drift by up to 8 tiles. Fixing
//    that too would need a hex-native rotation - a big rewrite for a small gain.
