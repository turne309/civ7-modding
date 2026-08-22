"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LegacyCivilizationNode = void 0;
const BaseNode_1 = require("./BaseNode");
class LegacyCivilizationNode extends BaseNode_1.BaseNode {
    civilizationType = 'CIVILIZATION_';
    adjective = 'adjective';
    age = 'adjective';
    fullName = 'FullName';
    name = 'Name';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.LegacyCivilizationNode = LegacyCivilizationNode;
//# sourceMappingURL=LegacyCivilizationNode.js.map