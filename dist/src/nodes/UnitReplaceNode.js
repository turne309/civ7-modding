"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnitReplaceNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnitReplaceNode extends BaseNode_1.BaseNode {
    civUniqueUnitType = 'UNIT_TYPE';
    replacesUnitType = 'UNIT_TYPE';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnitReplaceNode = UnitReplaceNode;
//# sourceMappingURL=UnitReplaceNode.js.map