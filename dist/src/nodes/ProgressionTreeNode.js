"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProgressionTreeNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ProgressionTreeNode extends BaseNode_1.BaseNode {
    progressionTreeType = 'TREE_';
    ageType = constants_1.AGE.ANTIQUITY;
    systemType = constants_1.SYSTEM.CULTURE;
    name = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ProgressionTreeNode = ProgressionTreeNode;
//# sourceMappingURL=ProgressionTreeNode.js.map