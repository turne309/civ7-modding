"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StringNode = void 0;
const BaseNode_1 = require("./BaseNode");
class StringNode extends BaseNode_1.BaseNode {
    _name = 'String';
    context = null;
    value = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
    toXmlElement() {
        return {
            _name: this._name,
            _attrs: {
                context: this.context,
            },
            _content: this.value
        };
    }
}
exports.StringNode = StringNode;
//# sourceMappingURL=StringNode.js.map