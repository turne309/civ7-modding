"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleMaintenanceNode = void 0;
const BaseNode_1 = require("./BaseNode");
const constants_1 = require("../constants");
class ConstructibleMaintenanceNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    yieldType = constants_1.YIELD.GOLD;
    amount = 1;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleMaintenanceNode = ConstructibleMaintenanceNode;
//# sourceMappingURL=ConstructibleMaintenanceNode.js.map