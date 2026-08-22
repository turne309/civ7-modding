"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProgressionTreeNodeNode = void 0;
const BaseNode_1 = require("./BaseNode");
class ProgressionTreeNodeNode extends BaseNode_1.BaseNode {
    progressionTreeNodeType = 'NODE_';
    progressionTree = 'TREE_';
    cost = 150;
    name = 'LOC_CIVIC__NAME';
    iconString = 'cult_aksum';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ProgressionTreeNodeNode = ProgressionTreeNodeNode;
//# sourceMappingURL=ProgressionTreeNodeNode.js.map