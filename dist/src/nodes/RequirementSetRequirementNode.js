"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequirementSetRequirementNode = void 0;
const BaseNode_1 = require("./BaseNode");
class RequirementSetRequirementNode extends BaseNode_1.BaseNode {
    requirementSetId = 'REQSET_';
    requirementId = 'REQ_';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.RequirementSetRequirementNode = RequirementSetRequirementNode;
//# sourceMappingURL=RequirementSetRequirementNode.js.map