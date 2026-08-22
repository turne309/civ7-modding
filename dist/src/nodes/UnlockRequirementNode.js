"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnlockRequirementNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnlockRequirementNode extends BaseNode_1.BaseNode {
    unlockType = 'UNLOCK_';
    requirementSetId = null;
    description = null;
    tooltip = null;
    narrativeText = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnlockRequirementNode = UnlockRequirementNode;
//# sourceMappingURL=UnlockRequirementNode.js.map