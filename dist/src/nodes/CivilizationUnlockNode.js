"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CivilizationUnlockNode = void 0;
const BaseNode_1 = require("./BaseNode");
const constants_1 = require("../constants");
class CivilizationUnlockNode extends BaseNode_1.BaseNode {
    civilizationDomain = '';
    civilizationType = 'CIVILIZATION_';
    type = 'CIVILIZATION_';
    kind = constants_1.KIND.CIVILIZATION;
    name = null;
    description = null;
    icon = null;
    ageDomain = 'StandardAges';
    ageType = constants_1.AGE.ANTIQUITY;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.CivilizationUnlockNode = CivilizationUnlockNode;
//# sourceMappingURL=CivilizationUnlockNode.js.map