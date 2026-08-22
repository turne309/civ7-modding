"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaderUnlockNode = void 0;
const BaseNode_1 = require("./BaseNode");
const constants_1 = require("../constants");
class LeaderUnlockNode extends BaseNode_1.BaseNode {
    leaderDomain = 'StandardLeaders';
    leaderType = null;
    ageDomain = 'StandardAges';
    ageType = constants_1.AGE.ANTIQUITY;
    type = null;
    kind = constants_1.KIND.CIVILIZATION;
    name = null;
    description = null;
    icon = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.LeaderUnlockNode = LeaderUnlockNode;
//# sourceMappingURL=LeaderUnlockNode.js.map