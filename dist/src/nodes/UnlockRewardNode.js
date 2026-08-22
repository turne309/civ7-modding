"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnlockRewardNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnlockRewardNode extends BaseNode_1.BaseNode {
    unlockType = 'UNLOCK_';
    name = null;
    description = null;
    icon = null;
    civUnlock = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnlockRewardNode = UnlockRewardNode;
//# sourceMappingURL=UnlockRewardNode.js.map