"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartBiasResourceNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class StartBiasResourceNode extends BaseNode_1.BaseNode {
    civilizationType = null;
    leaderType = null;
    resourceType = constants_1.RESOURCE.HORSES;
    score = 5;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.StartBiasResourceNode = StartBiasResourceNode;
//# sourceMappingURL=StartBiasResourceNode.js.map