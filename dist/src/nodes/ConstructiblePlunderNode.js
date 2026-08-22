"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructiblePlunderNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ConstructiblePlunderNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    plunderType = constants_1.PLUNDER.HEAL;
    amount = 30;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructiblePlunderNode = ConstructiblePlunderNode;
//# sourceMappingURL=ConstructiblePlunderNode.js.map