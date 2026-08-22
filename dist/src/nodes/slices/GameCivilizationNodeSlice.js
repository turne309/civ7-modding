"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameCivilizationNodeSlice = void 0;
const BaseNode_1 = require("../BaseNode");
class GameCivilizationNodeSlice extends BaseNode_1.BaseNode {
    civilizationType = 'CIVILIZATION_';
    capitalName = 'capitalName';
    adjective = 'adjective';
    fullName = 'FullName';
    name = 'Name';
    startingCivilizationLevelType = 'CIVILIZATION_LEVEL_FULL_CIV';
    randomCityNameDepth = 10;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
    static from(civilization) {
        return new GameCivilizationNodeSlice(civilization);
    }
}
exports.GameCivilizationNodeSlice = GameCivilizationNodeSlice;
//# sourceMappingURL=GameCivilizationNodeSlice.js.map