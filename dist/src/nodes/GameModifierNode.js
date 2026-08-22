"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameModifierNode = void 0;
const BaseNode_1 = require("./BaseNode");
class GameModifierNode extends BaseNode_1.BaseNode {
    modifierId = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.GameModifierNode = GameModifierNode;
//# sourceMappingURL=GameModifierNode.js.map