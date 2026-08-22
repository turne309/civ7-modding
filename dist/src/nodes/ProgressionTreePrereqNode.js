"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProgressionTreePrereqNode = void 0;
const BaseNode_1 = require("./BaseNode");
class ProgressionTreePrereqNode extends BaseNode_1.BaseNode {
    node = 'NODE_';
    prereqNode = 'NODE_';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ProgressionTreePrereqNode = ProgressionTreePrereqNode;
//# sourceMappingURL=ProgressionTreePrereqNode.js.map