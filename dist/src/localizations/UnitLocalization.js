"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnitLocalization = void 0;
const BaseLocalization_1 = require("./BaseLocalization");
class UnitLocalization extends BaseLocalization_1.BaseLocalization {
    name = '';
    description = '';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UnitLocalization = UnitLocalization;
//# sourceMappingURL=UnitLocalization.js.map