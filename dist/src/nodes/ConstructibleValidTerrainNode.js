"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleValidTerrainNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ConstructibleValidTerrainNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    terrainType = constants_1.TERRAIN.FLAT;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleValidTerrainNode = ConstructibleValidTerrainNode;
//# sourceMappingURL=ConstructibleValidTerrainNode.js.map