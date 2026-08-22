"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnitUpgradeNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnitUpgradeNode extends BaseNode_1.BaseNode {
    unit = 'UNIT_TYPE';
    upgradeUnit = 'UNIT_TYPE';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnitUpgradeNode = UnitUpgradeNode;
//# sourceMappingURL=UnitUpgradeNode.js.map