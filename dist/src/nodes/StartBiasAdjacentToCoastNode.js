"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartBiasAdjacentToCoastNode = void 0;
const BaseNode_1 = require("./BaseNode");
class StartBiasAdjacentToCoastNode extends BaseNode_1.BaseNode {
    civilizationType = null;
    leaderType = null;
    score = 5;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.StartBiasAdjacentToCoastNode = StartBiasAdjacentToCoastNode;
//# sourceMappingURL=StartBiasAdjacentToCoastNode.js.map