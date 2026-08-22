"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DistrictFreeConstructibleNode = void 0;
const BaseNode_1 = require("./BaseNode");
class DistrictFreeConstructibleNode extends BaseNode_1.BaseNode {
    constructibleType = 'CONSTRUCTIBLE_';
    districtType = 'DISTRICT_';
    featureType = null;
    resourceType = null;
    terrainType = null;
    biomeType = null;
    riverType = null;
    priority = null;
    tier = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.DistrictFreeConstructibleNode = DistrictFreeConstructibleNode;
//# sourceMappingURL=DistrictFreeConstructibleNode.js.map