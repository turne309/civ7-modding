"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnitCostNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class UnitCostNode extends BaseNode_1.BaseNode {
    unitType = 'UNIT_TYPE';
    yieldType = constants_1.YIELD.PRODUCTION;
    cost = 1;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnitCostNode = UnitCostNode;
//# sourceMappingURL=UnitCostNode.js.map