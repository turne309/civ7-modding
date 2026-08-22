"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CivilizationItemNode = void 0;
const BaseNode_1 = require("./BaseNode");
const constants_1 = require("../constants");
class CivilizationItemNode extends BaseNode_1.BaseNode {
    civilizationDomain = null;
    civilizationType = 'CIVILIZATION_';
    type = null;
    kind = constants_1.KIND.UNIT;
    name = null;
    description = null;
    icon = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.CivilizationItemNode = CivilizationItemNode;
//# sourceMappingURL=CivilizationItemNode.js.map