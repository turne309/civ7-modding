"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnlockConfigurationValueNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UnlockConfigurationValueNode extends BaseNode_1.BaseNode {
    unlockType = 'UNLOCK_';
    configurationValue = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnlockConfigurationValueNode = UnlockConfigurationValueNode;
//# sourceMappingURL=UnlockConfigurationValueNode.js.map