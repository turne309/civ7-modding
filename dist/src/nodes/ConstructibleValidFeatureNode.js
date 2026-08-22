"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleValidFeatureNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ConstructibleValidFeatureNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    featureType = constants_1.FEATURE.ICE;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleValidFeatureNode = ConstructibleValidFeatureNode;
//# sourceMappingURL=ConstructibleValidFeatureNode.js.map