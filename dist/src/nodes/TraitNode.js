"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TraitNode = void 0;
const BaseNode_1 = require("./BaseNode");
class TraitNode extends BaseNode_1.BaseNode {
    traitType = 'TRAIT_';
    name = null;
    description = null;
    internalOnly = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.TraitNode = TraitNode;
//# sourceMappingURL=TraitNode.js.map