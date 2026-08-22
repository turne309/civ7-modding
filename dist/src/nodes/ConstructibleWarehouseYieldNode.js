"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleWarehouseYieldNode = void 0;
const BaseNode_1 = require("./BaseNode");
class ConstructibleWarehouseYieldNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    requiresActivation = null;
    yieldChangeId = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleWarehouseYieldNode = ConstructibleWarehouseYieldNode;
//# sourceMappingURL=ConstructibleWarehouseYieldNode.js.map