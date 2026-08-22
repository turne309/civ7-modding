"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnitStatNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnitStatNode extends BaseNode_1.BaseNode {
    unitType = 'UNIT_TYPE';
    bombard = null;
    combat = null;
    range = null;
    rangedCombat = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnitStatNode = UnitStatNode;
//# sourceMappingURL=UnitStatNode.js.map