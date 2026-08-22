"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CivilizationLocalization = void 0;
const BaseLocalization_1 = require("./BaseLocalization");
class CivilizationLocalization extends BaseLocalization_1.BaseLocalization {
    name = 'test';
    description = 'text';
    fullName = 'text';
    adjective = 'text';
    abilityName = 'text';
    abilityDescription = 'text';
    unlockPlayAs = 'Play as [B]Something[/B].';
    cityNames = ['test city name'];
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.CivilizationLocalization = CivilizationLocalization;
//# sourceMappingURL=CivilizationLocalization.js.map