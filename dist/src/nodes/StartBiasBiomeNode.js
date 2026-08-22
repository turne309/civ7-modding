"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartBiasBiomeNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class StartBiasBiomeNode extends BaseNode_1.BaseNode {
    civilizationType = null;
    leaderType = null;
    biomeType = constants_1.BIOME.GRASSLAND;
    score = 5;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.StartBiasBiomeNode = StartBiasBiomeNode;
//# sourceMappingURL=StartBiasBiomeNode.js.map