"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleValidBiomeNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ConstructibleValidBiomeNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    biomeType = constants_1.BIOME.GRASSLAND;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleValidBiomeNode = ConstructibleValidBiomeNode;
//# sourceMappingURL=ConstructibleValidBiomeNode.js.map