"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnglishTextNode = void 0;
const BaseNode_1 = require("./BaseNode");
class EnglishTextNode extends BaseNode_1.BaseNode {
    _name = 'Row';
    tag = 'LOC_';
    text = 'text';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
    toXmlElement() {
        return {
            _name: this._name,
            _attrs: {
                Tag: this.tag,
            },
            _content: {
                Text: this.text
            }
        };
    }
}
exports.EnglishTextNode = EnglishTextNode;
//# sourceMappingURL=EnglishTextNode.js.map