"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleAdjacencyNode = void 0;
const BaseNode_1 = require("./BaseNode");
class ConstructibleAdjacencyNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    requiresActivation = null;
    yieldChangeId = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleAdjacencyNode = ConstructibleAdjacencyNode;
//# sourceMappingURL=ConstructibleAdjacencyNode.js.map