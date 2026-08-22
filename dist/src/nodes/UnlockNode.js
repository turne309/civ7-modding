"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnlockNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnlockNode extends BaseNode_1.BaseNode {
    unlockType = 'UNLOCK_';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnlockNode = UnlockNode;
//# sourceMappingURL=UnlockNode.js.map