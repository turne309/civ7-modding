"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleYieldChangeNode = void 0;
const BaseNode_1 = require("./BaseNode");
const constants_1 = require("../constants");
class ConstructibleYieldChangeNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    yieldType = constants_1.YIELD.GOLD;
    yieldChange = 1;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleYieldChangeNode = ConstructibleYieldChangeNode;
//# sourceMappingURL=ConstructibleYieldChangeNode.js.map