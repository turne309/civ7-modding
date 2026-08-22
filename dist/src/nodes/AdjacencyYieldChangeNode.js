"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdjacencyYieldChangeNode = void 0;
const node_crypto_1 = require("node:crypto");
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class AdjacencyYieldChangeNode extends BaseNode_1.BaseNode {
    id = (0, node_crypto_1.randomUUID)();
    age = null;
    yieldType = constants_1.YIELD.FOOD;
    yieldChange = 1;
    adjacentBiome = null;
    adjacentConstructible = null;
    adjacentConstructibleTag = null;
    adjacentDistrict = null;
    adjacentFeature = null;
    adjacentFeatureClass = null;
    adjacentLake = null;
    adjacentNaturalWonder = null;
    adjacentNavigableRiver = null;
    adjacentQuarter = null;
    adjacentResource = null;
    adjacentResourceClass = null;
    adjacentRiver = null;
    adjacentSeaResource = null;
    adjacentTerrain = null;
    adjacentUniqueQuarter = null;
    adjacentUniqueQuarterType = null;
    projectMaxYield = null;
    self = null;
    tilesRequired = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.AdjacencyYieldChangeNode = AdjacencyYieldChangeNode;
//# sourceMappingURL=AdjacencyYieldChangeNode.js.map