"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaderCivilizationBiasNode = void 0;
const BaseNode_1 = require("./BaseNode");
class LeaderCivilizationBiasNode extends BaseNode_1.BaseNode {
    civilizationDomain = null;
    civilizationType = null;
    leaderDomain = 'StandardLeaders';
    leaderType = null;
    bias = 4;
    reasonType = null;
    choiceType = 'LOC_CREATE_GAME_HISTORICAL_CHOICE';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.LeaderCivilizationBiasNode = LeaderCivilizationBiasNode;
//# sourceMappingURL=LeaderCivilizationBiasNode.js.map