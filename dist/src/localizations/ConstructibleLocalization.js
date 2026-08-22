"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleLocalization = void 0;
const BaseLocalization_1 = require("./BaseLocalization");
class ConstructibleLocalization extends BaseLocalization_1.BaseLocalization {
    name = 'test';
    description = 'text';
    tooltip = 'Tooltip';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleLocalization = ConstructibleLocalization;
//# sourceMappingURL=ConstructibleLocalization.js.map