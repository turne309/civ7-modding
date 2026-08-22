"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CivilizationNode = void 0;
const BaseNode_1 = require("./BaseNode");
class CivilizationNode extends BaseNode_1.BaseNode {
    civilizationType = 'CIVILIZATION_CUSTOM';
    adjective = null;
    capitalName = null;
    fullName = null;
    name = null;
    domain = null;
    startingCivilizationLevelType = 'CIVILIZATION_LEVEL_FULL_CIV';
    aiTargetCityPercentage = null;
    description = null;
    randomCityNameDepth = null;
    uniqueCultureProgressionTree = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.CivilizationNode = CivilizationNode;
//# sourceMappingURL=CivilizationNode.js.map