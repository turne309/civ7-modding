"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WarehouseYieldChangeNode = void 0;
const node_crypto_1 = require("node:crypto");
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class WarehouseYieldChangeNode extends BaseNode_1.BaseNode {
    id = (0, node_crypto_1.randomUUID)();
    age = constants_1.AGE.ANTIQUITY;
    yieldType = constants_1.YIELD.FOOD;
    yieldChange = 1;
    biomeInCity = null;
    constructibleInCity = null;
    districtInCity = null;
    featureClassInCity = null;
    featureInCity = null;
    lakeInCity = null;
    minorRiverInCity = null;
    naturalWonderInCity = null;
    navigableRiverInCity = null;
    overbuilt = null;
    resourceInCity = null;
    routeInCity = null;
    terrainInCity = null;
    terrainTagInCity = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.WarehouseYieldChangeNode = WarehouseYieldChangeNode;
//# sourceMappingURL=WarehouseYieldChangeNode.js.map