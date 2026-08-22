"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CivilizationTagNode = void 0;
const BaseNode_1 = require("./BaseNode");
class CivilizationTagNode extends BaseNode_1.BaseNode {
    civilizationDomain = 'CIVILIZATION_';
    civilizationType = 'CIVILIZATION_';
    tagType = 'CIVILIZATION_';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.CivilizationTagNode = CivilizationTagNode;
//# sourceMappingURL=CivilizationTagNode.js.map