"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartBiasTerrainNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class StartBiasTerrainNode extends BaseNode_1.BaseNode {
    civilizationType = null;
    leaderType = null;
    terrainType = constants_1.TERRAIN.FLAT;
    score = 5;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.StartBiasTerrainNode = StartBiasTerrainNode;
//# sourceMappingURL=StartBiasTerrainNode.js.map