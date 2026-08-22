"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartBiasRiverNode = void 0;
const BaseNode_1 = require("./BaseNode");
class StartBiasRiverNode extends BaseNode_1.BaseNode {
    civilizationType = null;
    leaderType = null;
    score = 5;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.StartBiasRiverNode = StartBiasRiverNode;
//# sourceMappingURL=StartBiasRiverNode.js.map