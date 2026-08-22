"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KindNode = void 0;
const BaseNode_1 = require("./BaseNode");
class KindNode extends BaseNode_1.BaseNode {
    kind = 'KIND_';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.KindNode = KindNode;
//# sourceMappingURL=KindNode.js.map