"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LegacyCivilizationTraitNode = void 0;
const BaseNode_1 = require("./BaseNode");
class LegacyCivilizationTraitNode extends BaseNode_1.BaseNode {
    traitType = 'TRAIT_';
    civilizationType = 'CIVILIZATION_';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.LegacyCivilizationTraitNode = LegacyCivilizationTraitNode;
//# sourceMappingURL=LegacyCivilizationTraitNode.js.map