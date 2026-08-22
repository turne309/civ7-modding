"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BuildingNode = void 0;
const BaseNode_1 = require("./BaseNode");
class BuildingNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    movable = false;
    traitType = null;
    allowsHolyCity = null;
    archaeologyResearch = null;
    buildQueue = null;
    capital = null;
    citizenSlots = null;
    cityCenterPriority = null;
    defenseModifier = null;
    grantFortification = null;
    housing = null;
    maxPlayerInstances = null;
    multiplePerCity = null;
    mustPurchase = null;
    outerDefenseHitPoints = null;
    outerDefenseStrength = null;
    purchasable = null;
    purchaseYield = null;
    town = null;
    workable = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.BuildingNode = BuildingNode;
//# sourceMappingURL=BuildingNode.js.map