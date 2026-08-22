"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TraditionNode = void 0;
const BaseNode_1 = require("./BaseNode");
class TraditionNode extends BaseNode_1.BaseNode {
    traditionType = 'TRADITION_';
    name = 'Name';
    description = 'Description';
    isCrisis = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.TraditionNode = TraditionNode;
//# sourceMappingURL=TraditionNode.js.map