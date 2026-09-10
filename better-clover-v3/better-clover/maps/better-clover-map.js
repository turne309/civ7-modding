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
  // --- Geometry -----------------------------------------------------------
  // No fixed island radius: fitGeometry() (Section 4) grid-searches the
  // ring anchor distance and each island's own reach cap to fill as much
  // of whatever grid actually loaded as it can, subject to minGap.
  minGap: 6,
  // minimum ocean tiles between any two island coastlines
  rimNoise: 0.14,
  // wobble on every island's coastline (0 = perfect circle)
  polarRows: 2,
  seamOceanCols: 5,
  // --- Relief -----------------------------------------------------------
  mountainThreshold: 0.7,
  hillThreshold: 0.6,
  // --- Distant Lands ------------------------------------------------------
  // 'centre': ring islands tagged WEST, centre tagged EAST. The centre is
  //           Distant Lands for everyone, so treasure resources spawn there
  //           and the Exploration Age economic legacy path works normally.
  // 'none'  : everything tagged WEST. No Distant Lands anywhere, so NO
  //           treasure resources spawn at all.
  distantLandsMode: "centre",
  // --- Resource quotas (identical on every ring island, by construction) --
  resourceQuota: { food: 5, production: 5, gold: 4, science: 3, culture: 3, happiness: 2 },
  centerQuota: { treasure: 8, factory: 5, gold: 3, production: 3 },
  naturalWonders: 8,
  debugDump: true
};
const B = { TUNDRA: 0, PLAINS: 1, GRASSLAND: 2, DESERT: 3, TROPICAL: 4 };
const BIOME_RAINFALL = { 0: 40, 1: 60, 2: 110, 3: 15, 4: 190 };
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
const MIN_USABLE_TILES = 160;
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
function ringAnchorOffsets(D) {
  const offs = [];
  for (let k = 0; k < 6; k++) {
    const phi = -Math.PI + k * (Math.PI / 3);
    offs.push({ dx: Math.round(D * Math.cos(phi)), dy: Math.round(D * Math.sin(phi)) });
  }
  return offs;
}
function buildAnchors(cx, cy, D) {
  const anchors = [{ x: cx, y: cy, id: "center" }];
  ringAnchorOffsets(D).forEach((off, k) => anchors.push({ x: cx + off.dx, y: cy + off.dy, id: k }));
  return anchors;
}
function nearestTwo(x, y, anchors) {
  let bestIdx = 0, bestDist = Infinity, secondDist = Infinity;
  for (let i = 0; i < anchors.length; i++) {
    const d = Math.hypot(x - anchors[i].x, y - anchors[i].y);
    if (d < bestDist) {
      secondDist = bestDist;
      bestIdx = i;
      bestDist = d;
    } else if (d < secondDist) {
      secondDist = d;
    }
  }
  return { bestIdx, bestDist, secondDist };
}
function makeNoiseFields(seedBase) {
  return {
    elevN: makeOctaves(seedBase + 16),
    tempN: makeOctaves(seedBase + 32),
    moistN: makeOctaves(seedBase + 48),
    rimN: makeValueNoise(seedBase + 64, 6, 2)
  };
}
function cellFromNoise(fields, r, angle) {
  const e = fields.elevN(r, angle);
  let terrain = CELL.FLAT;
  if (e > CFG.mountainThreshold) terrain = CELL.MOUNTAIN;
  else if (e > CFG.hillThreshold) terrain = CELL.HILL;
  const t = fields.tempN(r, angle);
  const m = fields.moistN(r, angle);
  let biome;
  if (t < 0.34) biome = B.TUNDRA;
  else if (t > 0.66) biome = m > 0.45 ? B.TROPICAL : B.DESERT;
  else biome = m > 0.5 ? B.GRASSLAND : B.PLAINS;
  return { terrain, biome };
}
function countTilesForGeometry(width, height, anchors, minGap, maxRadius) {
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
function fitGeometry(width, height) {
  const halfH = Math.floor(height / 2) - CFG.polarRows;
  const halfW = Math.floor(width / 2) - CFG.seamOceanCols;
  const cx = Math.floor(width / 2), cy = Math.floor(height / 2);
  const step = Math.max(1, Math.round(Math.min(halfW, halfH) / 20));
  const searchMax = halfW + halfH;
  let best = { D: step, R: step, score: -1 };
  for (let D = step; D <= searchMax; D += step) {
    if (D + step > halfW + step) break;
    for (let R = step; R <= searchMax; R += step) {
      if (D + R > halfW + step) continue;
      if (0.866 * D + R > halfH + step) continue;
      const anchors2 = buildAnchors(cx, cy, D);
      const counts = countTilesForGeometry(width, height, anchors2, CFG.minGap, R);
      const score = Math.min(counts[1], counts[2], counts[3], counts[4], counts[5], counts[6]);
      if (score > best.score) best = { D, R, score };
    }
  }
  const anchors = buildAnchors(cx, cy, best.D);
  console.log(`BETTER CLOVER: grid ${width}x${height} -> D=${best.D} maxRadius=${best.R} (worst-case ring island ~${best.score} tiles before rim wobble/equalisation)`);
  return { maxRadius: best.R, anchors };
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
function equaliseRingIslands(ringCells, ringAnchors) {
  const target = Math.min(...ringCells.map((c) => c.length));
  console.log(`BETTER CLOVER: equalising all six ring islands to ${target} land tiles`);
  return ringCells.map((cells, i) => {
    if (cells.length <= target) return cells;
    const anchor = ringAnchors[i];
    const sorted = cells.slice().sort((a, b) => Math.hypot(a.x - anchor.x, a.y - anchor.y) - Math.hypot(b.x - anchor.x, b.y - anchor.y));
    return sorted.slice(0, target);
  });
}
function generateIslands(width, height, geo) {
  const { anchors, maxRadius } = geo;
  const ringFields = makeNoiseFields(48879);
  const centerFields = makeNoiseFields(12648430);
  const buckets = anchors.map(() => []);
  for (let y = CFG.polarRows; y < height - CFG.polarRows; y++) {
    for (let x = 0; x < width; x++) {
      const { bestIdx, bestDist, secondDist } = nearestTwo(x, y, anchors);
      if (secondDist - bestDist < CFG.minGap) continue;
      const anchor = anchors[bestIdx];
      const fields = anchor.id === "center" ? centerFields : ringFields;
      let r = bestDist / maxRadius;
      if (r === 0) r = 1e-6;
      const angle = (Math.atan2(y - anchor.y, x - anchor.x) + Math.PI) / (2 * Math.PI);
      const wobble = (fields.rimN(angle, 0.5) - 0.5) * 2 * CFG.rimNoise;
      if (r > 1 + wobble) continue;
      const { terrain, biome } = cellFromNoise(fields, r, angle);
      buckets[bestIdx].push({ x, y, terrain, biome });
    }
  }
  for (let i = 0; i < buckets.length; i++) buckets[i] = keepLargestBlob(buckets[i]);
  const ringCells = equaliseRingIslands(buckets.slice(1), anchors.slice(1));
  function stamp(cells) {
    const tiles = [];
    for (const c of cells) {
      let terrain = globals.g_FlatTerrain;
      if (c.terrain === CELL.HILL) terrain = globals.g_HillTerrain;
      else if (c.terrain === CELL.MOUNTAIN) terrain = globals.g_MountainTerrain;
      TerrainBuilder.setTerrainType(c.x, c.y, terrain);
      tiles.push({ x: c.x, y: c.y, biome: c.biome });
    }
    return tiles;
  }
  const center = { id: "center", tiles: stamp(buckets[0]) };
  const ring = ringCells.map((cells, k) => ({ id: k, tiles: stamp(cells) }));
  console.log(`BETTER CLOVER: centre -> ${center.tiles.length} land tiles`);
  for (const isle of ring) console.log(`BETTER CLOVER: isle ${isle.id} -> ${isle.tiles.length} land tiles`);
  return { center, ring };
}
function tagLandmasses(center, ring) {
  const useCentre = CFG.distantLandsMode === "centre";
  for (const isle of ring) {
    for (const t of isle.tiles) {
      TerrainBuilder.setLandmassRegionId(t.x, t.y, LandmassRegion.LANDMASS_REGION_WEST);
    }
  }
  const centreRegion = useCentre ? LandmassRegion.LANDMASS_REGION_EAST : LandmassRegion.LANDMASS_REGION_WEST;
  for (const t of center.tiles) {
    TerrainBuilder.setLandmassRegionId(t.x, t.y, centreRegion);
  }
  console.log(`BETTER CLOVER: region ids set - ring WEST, centre ` + (useCentre ? "EAST (Distant Lands for all six players)" : "WEST (no Distant Lands; treasure will not spawn)"));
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
  console.log(`BETTER CLOVER: reverted ${toRevert.length} shallow-water tile(s) not adjacent to land back to deep ocean`);
}
function applyTemplateBiomes(islands) {
  for (const isle of islands) {
    for (const t of isle.tiles) {
      TerrainBuilder.setBiomeType(t.x, t.y, engineBiome(t.biome));
      TerrainBuilder.setRainfall(t.x, t.y, BIOME_RAINFALL[t.biome]);
    }
  }
}
function hasNavigableRiver(island) {
  return island.tiles.some((t) => GameplayMap.getTerrainType(t.x, t.y) === globals.g_NavigableRiverTerrain);
}
function carveNavigableRiver(island) {
  let start = null, bestElev = -1;
  for (const t of island.tiles) {
    if (GameplayMap.isMountain(t.x, t.y)) continue;
    const e = GameplayMap.getElevation(t.x, t.y);
    if (e > bestElev) {
      bestElev = e;
      start = t;
    }
  }
  if (!start) return false;
  let target = null, bestDist = 1e9;
  for (const t of island.tiles) {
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
  console.log(`BETTER CLOVER: carved fallback river on island ${island.id}`);
  return true;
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
      console.log(`BETTER CLOVER: WARNING island ${island.id} got ${placed}/${count} of '${role}'. Check the resource names in RESOURCE_ROLES against your install.`);
    }
  }
}
function requestMapData(initParams) {
  console.log(`BETTER CLOVER: requestMapData ${initParams.width} x ${initParams.height}`);
  engine.call("SetMapInitData", initParams);
}
function generateMap() {
  console.log("BETTER CLOVER: ==== generation start ====");
  const width = GameplayMap.getGridWidth();
  const height = GameplayMap.getGridHeight();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      TerrainBuilder.setTerrainType(x, y, globals.g_OceanTerrain);
  const geo = fitGeometry(width, height);
  const { center, ring } = generateIslands(width, height, geo);
  const allIslands = [center, ...ring];
  AreaBuilder.recalculateAreas();
  if (ring[0].tiles.length < MIN_USABLE_TILES) {
    console.log("BETTER CLOVER: ******************************************************");
    console.log(`BETTER CLOVER: MAP TOO SMALL - each ring island only got ${ring[0].tiles.length} land tiles, below the ${MIN_USABLE_TILES} needed for 3 cities + 5 towns.`);
    console.log("BETTER CLOVER: Restart on Huge and set players to 6 by hand.");
    console.log("BETTER CLOVER: ******************************************************");
  }
  tagLandmasses(center, ring);
  const uiMapSize = GameplayMap.getMapSize();
  const mapInfo = GameInfo.Maps.lookup(uiMapSize);
  const iNumNaturalWonders = mapInfo ? mapInfo.NumNaturalWonders : CFG.naturalWonders;
  const iTilesPerLake = mapInfo ? mapInfo.LakeGenerationFrequency : 22;
  const aliveMajors = Players.getAliveMajorIds();
  const iNumPlayers = aliveMajors.length > 0 ? aliveMajors.length : 6;
  console.log(`BETTER CLOVER: placing ${iNumPlayers} major players on 6 ring islands`);
  if (iNumPlayers > 6) {
    console.log("BETTER CLOVER: ******************************************************");
    console.log(`BETTER CLOVER: ${iNumPlayers} players but only 6 islands - some will share`);
    console.log("BETTER CLOVER: an island, which breaks the whole point of this map.");
    console.log("BETTER CLOVER: Set the player count to 6 in game setup.");
    console.log("BETTER CLOVER: ******************************************************");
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
  for (const isle of ring) placeQuota(isle, CFG.resourceQuota, 48879 + Number(isle.id) * 7919);
  placeQuota(center, CFG.centerQuota, 12648430);
  const regionTiles = [];
  for (let i = 0; i < iNumPlayers; i++) regionTiles.push([]);
  const ringOwners = [];
  for (let k = 0; k < 6; k++) ringOwners.push([]);
  for (let i = 0; i < iNumPlayers; i++) ringOwners[i % 6].push(i);
  for (let k = 0; k < 6; k++) {
    const owners = ringOwners[k];
    if (owners.length === 0) continue;
    const tiles = ring[k].tiles;
    if (owners.length === 1) {
      regionTiles[owners[0]] = tiles.slice();
    } else {
      const sorted = tiles.slice().sort((a, b) => a.x - b.x || a.y - b.y);
      const per = Math.floor(sorted.length / owners.length);
      owners.forEach((o, idx) => {
        const start = idx * per;
        const end = idx === owners.length - 1 ? sorted.length : start + per;
        regionTiles[o] = sorted.slice(start, end);
      });
    }
  }
  const playerRegions = [];
  for (let i = 0; i < iNumPlayers; i++) {
    const region = new PlayerRegion();
    region.tiles = regionTiles[i].map((t) => ({ x: t.x, y: t.y }));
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
  console.log("BETTER CLOVER: ==== generation complete ====");
}
engine.on("RequestMapInitData", requestMapData);
engine.on("GenerateMap", generateMap);
