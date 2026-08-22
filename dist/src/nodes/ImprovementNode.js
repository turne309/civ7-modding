"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImprovementNode = void 0;
const BaseNode_1 = require("./BaseNode");
class ImprovementNode extends BaseNode_1.BaseNode {
    constructibleType = `IMPROVEMENT_`;
    adjacentSeaResource = null;
    airSlots = null;
    barbarianCamp = null;
    buildInLine = null;
    buildOnFrontier = null;
    canBuildOnNonDistrict = null;
    canBuildOutsideTerritory = null;
    cityBuildable = null;
    defenseModifier = null;
    discoveryType = null;
    dispersalGold = null;
    domain = null;
    grantFortification = null;
    icon = null;
    ignoreNaturalYields = null;
    improvementOnRemove = null;
    mustBeAppealing = null;
    onePerSettlement = null;
    removeOnEntry = null;
    resourceTier = null;
    sameAdjacentValid = null;
    traitType = null;
    unitBuildable = null;
    weaponSlots = null;
    workable = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ImprovementNode = ImprovementNode;
//# sourceMappingURL=ImprovementNode.js.map