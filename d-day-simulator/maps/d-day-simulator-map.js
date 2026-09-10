import { PlayerRegion, assignStartPositionsFromTiles } from "/base-standard/maps/assign-starting-plots.js";
import { expandCoasts, generateLakes, buildRainfallMap } from "/base-standard/maps/elevation-terrain-generator.js";
import { addFeatures, designateBiomes } from "/base-standard/maps/feature-biome-generator.js";
import * as globals from "/base-standard/maps/map-globals.js";
import { auditMinimumResourcesPlacement } from "/base-standard/maps/map-utilities.js";
import { addNaturalWonders } from "/base-standard/maps/natural-wonder-generator.js";
import { generateResources } from "/base-standard/maps/resource-generator.js";
import { addVolcanoes, addTundraVolcanoes } from "/base-standard/maps/volcano-generator.js";
import { generateSnow, dumpPermanentSnow } from "/base-standard/maps/snow-generator.js";
import { generateDiscoveries } from "/base-standard/maps/discovery-generator.js";
import { assignAdvancedStartRegions } from "/base-standard/maps/assign-advanced-start-region.js";
import { dumpTerrain, dumpBiomes, dumpResources, dumpContinents, dumpElevation, dumpRainfall, dumpFeatures } from "/base-standard/maps/map-debug-helpers.js";
const CFG = {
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
  coastNoise: 0.1,
  // Low on purpose: the two attacker islands should read as clean
  // rectangles (per explicit feedback - the higher coastNoise this
  // started at cut deep bays/necks into them), not organic blobs. A small
  // amount still keeps the coastline from being a perfectly straight,
  // unnatural-looking line.
  islandCoastNoise: 0.03,
  townHillThreshold: 0.66,
  townMountainThreshold: 0.9,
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
  debugDump: true
};
const B = { TUNDRA: 0, PLAINS: 1, GRASSLAND: 2, DESERT: 3, TROPICAL: 4 };
const BIOME_RAINFALL = { 0: 40, 1: 60, 2: 110, 3: 15, 4: 190 };
const ISLAND_BIOME = B.TROPICAL;
function engineBiome(b) {
  switch (b) {
    case B.TUNDRA:
      return globals.g_TundraBiome;
    case B.PLAINS:
      return globals.g_PlainsBiome;
    case B.GRASSLAND:
      return globals.g_GrasslandBiome;
    case B.DESERT:
      return globals.g_DesertBiome;
    default:
      return globals.g_TropicalBiome;
  }
}
const CELL = { WATER: 0, FLAT: 1, HILL: 2, MOUNTAIN: 3 };
const MIN_DEFENDER_TILES = 600;
const MIN_ISLAND_TILES = 400;
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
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
  return function(u, v) {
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
  return function(u, v) {
    let total = 0, amp = 1, norm = 0;
    for (const n of layers) {
      total += n(u, v) * amp;
      norm += amp;
      amp *= 0.5;
    }
    return total / norm;
  };
}
function make1DNoise(seed, samples) {
  const n2 = makeValueNoise(seed, samples, 2);
  return (t) => n2(t, 0.5);
}
function makeNoiseFields(seedBase) {
  return {
    elevN: makeOctaves(seedBase + 16),
    tempN: makeOctaves(seedBase + 32),
    moistN: makeOctaves(seedBase + 48)
  };
}
function sampleCell(fields, u, v, hillT, mountainT) {
  const e = fields.elevN(u, v);
  let terrain = CELL.FLAT;
  if (e > mountainT) terrain = CELL.MOUNTAIN;
  else if (e > hillT) terrain = CELL.HILL;
  const t = fields.tempN(u, v);
  const m = fields.moistN(u, v);
  let biome;
  if (t < 0.32) biome = B.TUNDRA;
  else if (t > 0.68) biome = m > 0.45 ? B.TROPICAL : B.DESERT;
  else biome = m > 0.5 ? B.GRASSLAND : B.PLAINS;
  return { terrain, biome };
}
function computeLayout(width, height) {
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
  const islands = [
    { id: "north", xMin, xMax, edgeY: 0, growSign: 1, rowSpanNominal },
    { id: "south", xMin, xMax, edgeY: height - 1, growSign: -1, rowSpanNominal }
  ];
  console.log(`D-DAY SIMULATOR: grid ${width}x${height} -> wall=0..${wallEnd} defenderRight=${defenderMaxRight} beachFrom=${beachZoneStart} channelEnd=${islandsStart} islands x=[${xMin}..${xMax}] rowSpan=${rowSpanNominal} meetGap=${meetGap} rightMargin=${rightMargin}`);
  return { wallEnd, beachZoneStart, defenderMaxRight, channelEnd: islandsStart, islands };
}
function keepLargestBlob(cells) {
  if (cells.length === 0) return cells;
  const key = (x, y) => x * 1e5 + y;
  const map = /* @__PURE__ */ new Map();
  for (const c of cells) map.set(key(c.x, c.y), c);
  const seen = /* @__PURE__ */ new Set();
  let bestBlob = [];
  for (const start of map.keys()) {
    if (seen.has(start)) continue;
    const stack = [start], blob = [];
    seen.add(start);
    while (stack.length) {
      const k = stack.pop();
      blob.push(k);
      const c = map.get(k);
      const nbrs = [key(c.x - 1, c.y), key(c.x + 1, c.y), key(c.x, c.y - 1), key(c.x, c.y + 1)];
      for (const n of nbrs) {
        if (map.has(n) && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    if (blob.length > bestBlob.length) bestBlob = blob;
  }
  return bestBlob.map((k) => map.get(k));
}
function generateDefender(width, height, layout) {
  const tiles = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < layout.wallEnd; x++) {
      TerrainBuilder.setTerrainType(x, y, globals.g_MountainTerrain);
      const biome = y < CFG.polarRows || y >= height - CFG.polarRows ? B.TUNDRA : B.PLAINS;
      tiles.push({ x, y, biome });
    }
  }
  const rightNoise = make1DNoise(53457, 6);
  const fields = makeNoiseFields(53460);
  const zoneSpan = layout.defenderMaxRight - layout.wallEnd;
  const wobbleAmpX = Math.round(zoneSpan * CFG.coastNoise);
  for (let y = 0; y < height; y++) {
    const vRow = y / height;
    const eastWobble = Math.round((rightNoise(vRow) - 0.5) * 2 * wobbleAmpX);
    const rightEdge = layout.defenderMaxRight + eastWobble;
    for (let x = layout.wallEnd; x < rightEdge; x++) {
      const uCol = (x - layout.wallEnd) / zoneSpan;
      const isBeach = x >= layout.beachZoneStart;
      let terrain = CELL.FLAT;
      let biome;
      if (isBeach) {
        biome = B.DESERT;
      } else {
        const sample = sampleCell(fields, uCol, vRow, CFG.townHillThreshold, CFG.townMountainThreshold);
        terrain = sample.terrain;
        biome = sample.biome === B.DESERT || sample.biome === B.TROPICAL ? B.PLAINS : sample.biome;
      }
      let engTerrain = globals.g_FlatTerrain;
      if (terrain === CELL.HILL) engTerrain = globals.g_HillTerrain;
      else if (terrain === CELL.MOUNTAIN) engTerrain = globals.g_MountainTerrain;
      TerrainBuilder.setTerrainType(x, y, engTerrain);
      tiles.push({ x, y, biome });
    }
  }
  console.log(`D-DAY SIMULATOR: defender mainland -> ${tiles.length} land tiles`);
  return { id: "defender", tiles };
}
function carveDefensiveRidges(defender, layout, height) {
  const landSet = new Set(defender.tiles.map((t) => `${t.x},${t.y}`));
  const inLand = (x, y) => landSet.has(`${x},${y}`);
  const cx = layout.beachZoneStart - CFG.ridgeInset;
  const margin = Math.max(2, Math.round(height * 0.04));
  const usable = Math.max(1, height - 2 * margin);
  const count = Math.max(3, Math.round(height / CFG.ridgeSpacing));
  const jitterNoise = make1DNoise(791039, 6);
  const offsets = [
    [-2, -2, CELL.HILL],
    [-1, -2, CELL.HILL],
    [0, -2, CELL.HILL],
    [-2, -1, CELL.HILL],
    [-2, 0, CELL.MOUNTAIN],
    [-2, 1, CELL.HILL],
    [-1, 2, CELL.HILL],
    [0, 2, CELL.HILL]
  ];
  let placed = 0;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const jitter = Math.round((jitterNoise(t) - 0.5) * 2 * (usable / count) * 0.4);
    const cy = margin + Math.round(usable * t) + jitter;
    for (const [dx, dy, cell] of offsets) {
      const x = cx + dx, y = cy + dy;
      if (x >= layout.beachZoneStart) continue;
      if (!inLand(x, y)) continue;
      const engTerrain = cell === CELL.MOUNTAIN ? globals.g_MountainTerrain : globals.g_HillTerrain;
      TerrainBuilder.setTerrainType(x, y, engTerrain);
    }
    placed++;
  }
  console.log(`D-DAY SIMULATOR: carved ${placed} defensive ridge position(s) inland of the beach`);
}
function generateEdgeIsland(spec, height, seed) {
  const { xMin, xMax, edgeY, growSign, rowSpanNominal } = spec;
  const fields = makeNoiseFields(seed);
  const westNoise = make1DNoise(seed + 81, 6);
  const eastNoise = make1DNoise(seed + 82, 6);
  const innerNoise = make1DNoise(seed + 83, 6);
  const colSpan = xMax - xMin;
  const wobbleAmpX = Math.round(colSpan * CFG.islandCoastNoise);
  const wobbleAmpRow = Math.round(rowSpanNominal * CFG.islandCoastNoise);
  const candidates = [];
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
  const tiles = [];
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
function generateIslands(layout, height) {
  return layout.islands.map((spec, idx) => generateEdgeIsland(spec, height, 59991 + idx * 273));
}
function generateChannelIslets(layout, height, count) {
  const channelWidth = layout.channelEnd - layout.defenderMaxRight;
  if (channelWidth < 4) {
    console.log("D-DAY SIMULATOR: channel too narrow for islets, skipping");
    return [];
  }
  const rand = mulberry32(90087);
  const regions = [];
  for (let i = 0; i < count; i++) {
    const cy = Math.round((i + 0.5) / count * height);
    const cx = layout.defenderMaxRight + 2 + Math.round(rand() * Math.max(1, channelWidth - 4));
    if (cy < 0 || cy >= height) continue;
    if (!GameplayMap.isWater(cx, cy)) continue;
    const size = 1 + Math.floor(rand() * CFG.channelIsletMaxSize);
    const biome = rand() < 0.5 ? B.PLAINS : B.GRASSLAND;
    const tiles = [{ x: cx, y: cy, biome }];
    const used = /* @__PURE__ */ new Set([`${cx},${cy}`]);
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
function tagLandmasses(defender, islands, islets) {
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
  console.log("D-DAY SIMULATOR: region ids set - mainland+islets WEST, attacker islands EAST (Distant Lands)");
}
function enforceShallowWaterLimit(width, height) {
  const toRevert = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (GameplayMap.getTerrainType(x, y) !== globals.g_CoastTerrain) continue;
      let touchesLand = false;
      for (let dir = 0; dir < DirectionTypes.NUM_DIRECTION_TYPES; dir++) {
        const adj = GameplayMap.getAdjacentPlotLocation({ x, y }, dir);
        if (!GameplayMap.isWater(adj.x, adj.y)) {
          touchesLand = true;
          break;
        }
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
function applyTemplateBiomes(regions) {
  for (const region of regions) {
    for (const t of region.tiles) {
      TerrainBuilder.setBiomeType(t.x, t.y, engineBiome(t.biome));
      TerrainBuilder.setRainfall(t.x, t.y, BIOME_RAINFALL[t.biome]);
    }
  }
}
function hasNavigableRiver(tiles) {
  return tiles.some((t) => GameplayMap.getTerrainType(t.x, t.y) === globals.g_NavigableRiverTerrain);
}
function carveNavigableRiver(tiles, start) {
  let target = null, bestDist = 1e9;
  for (const t of tiles) {
    if (!GameplayMap.isCoastalLand(t.x, t.y)) continue;
    const d = GameplayMap.getPlotDistance(start.x, start.y, t.x, t.y);
    if (d < bestDist) {
      bestDist = d;
      target = t;
    }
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
function carveRiversForIsland(island, count) {
  let remaining = count;
  if (hasNavigableRiver(island.tiles)) remaining -= 1;
  if (remaining <= 0) return;
  const byElevation = island.tiles.filter((t) => !GameplayMap.isMountain(t.x, t.y)).map((t) => ({ t, e: GameplayMap.getElevation(t.x, t.y) })).sort((a, b) => b.e - a.e);
  const usedBuckets = /* @__PURE__ */ new Set();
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
const RESOURCE_ROLES = {
  food: ["RESOURCE_WHEAT", "RESOURCE_FISH", "RESOURCE_RICE", "RESOURCE_MAIZE", "RESOURCE_SHEEP"],
  production: ["RESOURCE_IRON", "RESOURCE_HORSES", "RESOURCE_STONE", "RESOURCE_WHALES"],
  gold: ["RESOURCE_GOLD", "RESOURCE_SILVER", "RESOURCE_SALT", "RESOURCE_FURS"],
  science: ["RESOURCE_LAPIS_LAZULI", "RESOURCE_JADE", "RESOURCE_MARBLE"],
  culture: ["RESOURCE_DYES", "RESOURCE_IVORY", "RESOURCE_SILK"],
  happiness: ["RESOURCE_WINE", "RESOURCE_INCENSE", "RESOURCE_CAMELS"],
  treasure: ["RESOURCE_SUGAR", "RESOURCE_SPICES", "RESOURCE_TEA", "RESOURCE_COCOA"],
  factory: ["RESOURCE_COAL", "RESOURCE_OIL", "RESOURCE_RUBBER", "RESOURCE_NITER"]
};
function placeQuota(region, quota, seed) {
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
      console.log(`D-DAY SIMULATOR: WARNING ${region.id} got ${placed}/${count} of '${role}'. Check the resource names in RESOURCE_ROLES against your install.`);
    }
  }
}
function requestMapData(initParams) {
  console.log(`D-DAY SIMULATOR: requestMapData ${initParams.width} x ${initParams.height}`);
  engine.call("SetMapInitData", initParams);
}
function generateMap() {
  console.log("D-DAY SIMULATOR: ==== generation start ====");
  const width = GameplayMap.getGridWidth();
  const height = GameplayMap.getGridHeight();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      TerrainBuilder.setTerrainType(x, y, globals.g_OceanTerrain);
  const layout = computeLayout(width, height);
  const defender = generateDefender(width, height, layout);
  carveDefensiveRidges(defender, layout, height);
  const islands = generateIslands(layout, height);
  const islets = generateChannelIslets(layout, height, CFG.channelIsletCount);
  const allRegions = [defender, ...islands, ...islets];
  AreaBuilder.recalculateAreas();
  if (defender.tiles.length < MIN_DEFENDER_TILES) {
    console.log("D-DAY SIMULATOR: ******************************************************");
    console.log(`D-DAY SIMULATOR: DEFENDER MAINLAND SMALL - only ${defender.tiles.length} land tiles.`);
    console.log("D-DAY SIMULATOR: Consider a larger map size.");
    console.log("D-DAY SIMULATOR: ******************************************************");
  }
  for (const isle of islands) {
    if (isle.tiles.length < MIN_ISLAND_TILES) {
      console.log("D-DAY SIMULATOR: ******************************************************");
      console.log(`D-DAY SIMULATOR: ${isle.id} SMALL - only ${isle.tiles.length} land tiles.`);
      console.log("D-DAY SIMULATOR: Consider a larger map size.");
      console.log("D-DAY SIMULATOR: ******************************************************");
    }
  }
  tagLandmasses(defender, islands, islets);
  const uiMapSize = GameplayMap.getMapSize();
  const mapInfo = GameInfo.Maps.lookup(uiMapSize);
  const iNumNaturalWonders = mapInfo ? mapInfo.NumNaturalWonders : CFG.naturalWonders;
  const iTilesPerLake = mapInfo ? mapInfo.LakeGenerationFrequency : 22;
  const aliveMajors = Players.getAliveMajorIds();
  const iNumPlayers = aliveMajors.length > 0 ? aliveMajors.length : 3;
  console.log(`D-DAY SIMULATOR: placing ${iNumPlayers} player(s) - player 0 defends, the rest attack`);
  if (iNumPlayers > 1 + islands.length) {
    console.log("D-DAY SIMULATOR: ******************************************************");
    console.log(`D-DAY SIMULATOR: ${iNumPlayers} players but only ${islands.length} attacker islands -`);
    console.log("D-DAY SIMULATOR: each island still gets exactly one player; everyone beyond");
    console.log("D-DAY SIMULATOR: that spawns on the defending mainland instead.");
    console.log("D-DAY SIMULATOR: ******************************************************");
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
  generateResources(width, height);
  for (const t of defender.tiles) ResourceBuilder.setResourceType(t.x, t.y, ResourceTypes.NO_RESOURCE);
  for (const isle of islets) {
    for (const t of isle.tiles) ResourceBuilder.setResourceType(t.x, t.y, ResourceTypes.NO_RESOURCE);
  }
  console.log("D-DAY SIMULATOR: cleared all resources from the defending side (mainland + channel islets)");
  islands.forEach((isle, idx) => placeQuota(isle, CFG.islandResourceQuota, 59991 + idx * 273));
  const townTiles = defender.tiles.filter((t) => t.x >= layout.wallEnd && t.x < layout.beachZoneStart);
  const attackerPlayers = [];
  const defenderPlayers = [0];
  for (let i = 1; i < iNumPlayers; i++) {
    if (attackerPlayers.length < islands.length) attackerPlayers.push(i);
    else defenderPlayers.push(i);
  }
  const playerRegions = [];
  function splitTilesAmong(tiles, owners, landmassId) {
    const sorted = owners.length <= 1 ? tiles : tiles.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    const per = Math.floor(sorted.length / owners.length);
    owners.forEach((playerIdx, idx) => {
      const start = idx * per;
      const end = idx === owners.length - 1 ? sorted.length : start + per;
      const region = new PlayerRegion();
      region.tiles = sorted.slice(start, end).map((t) => ({ x: t.x, y: t.y }));
      region.landmassId = landmassId;
      region.regionId = playerIdx;
      playerRegions.push(region);
    });
  }
  splitTilesAmong(townTiles, defenderPlayers, LandmassRegion.LANDMASS_REGION_WEST);
  console.log(`D-DAY SIMULATOR: defender mainland -> player(s) ${defenderPlayers.join(", ")}, ${townTiles.length} town-zone tiles`);
  islands.forEach((isle, k) => {
    const owner = attackerPlayers[k];
    if (owner === void 0) {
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
  console.log("D-DAY SIMULATOR: ==== generation complete ====");
}
engine.on("RequestMapInitData", requestMapData);
engine.on("GenerateMap", generateMap);
