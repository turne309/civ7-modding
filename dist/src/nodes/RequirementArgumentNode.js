"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequirementArgumentNode = void 0;
const BaseNode_1 = require("./BaseNode");
class RequirementArgumentNode extends BaseNode_1.BaseNode {
    requirementId = 'REQ_';
    name = null;
    value = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.RequirementArgumentNode = RequirementArgumentNode;
//# sourceMappingURL=RequirementArgumentNode.js.map