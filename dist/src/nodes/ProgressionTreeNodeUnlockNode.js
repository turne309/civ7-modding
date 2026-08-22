"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProgressionTreeNodeUnlockNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ProgressionTreeNodeUnlockNode extends BaseNode_1.BaseNode {
    progressionTreeNodeType = 'NODE_';
    targetKind = constants_1.KIND.MODIFIER;
    targetType = 'MOD_';
    unlockDepth = 1;
    hidden = null;
    aIIgnoreUnlockValue = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ProgressionTreeNodeUnlockNode = ProgressionTreeNodeUnlockNode;
//# sourceMappingURL=ProgressionTreeNodeUnlockNode.js.map