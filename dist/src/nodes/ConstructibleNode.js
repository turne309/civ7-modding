"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ConstructibleNode extends BaseNode_1.BaseNode {
    constructibleClass = constants_1.CONSTRUCTIBLE_CLASS.BUILDING;
    constructibleType = 'BUILDING_';
    cost = 1;
    name = 'test';
    population = 1;
    adjacentDistrict = null;
    adjacentLake = null;
    adjacentRiver = null;
    adjacentTerrain = null;
    age = null;
    archaeology = null;
    canBeHidden = null;
    costProgressionModel = null;
    costProgressionParam1 = null;
    defense = null;
    description = null;
    discovery = null;
    districtDefense = null;
    existingDistrictOnly = null;
    immuneDamage = null;
    inRailNetwork = null;
    militaryDomain = null;
    noFeature = null;
    noRiver = null;
    productionBoostOverRoute = null;
    repairable = null;
    requiresAppealPlacement = null;
    requiresDistantLands = null;
    requiresHomeland = null;
    requiresUnlock = null;
    riverPlacement = null;
    tooltip = null;
    victoryItem = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleNode = ConstructibleNode;
//# sourceMappingURL=ConstructibleNode.js.map