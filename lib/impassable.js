"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.impassable = exports.toPartnersLand = exports.fromLand = void 0;
// What a ruleset's `Impassable` rules ask, so that routes (a GoTo, a computer player's route) go round a treaty
//  partner's land and following one never breaks a treaty by accident.
// The step starts on land.
const fromLand = (unit, to, from) => from.isLand();
exports.fromLand = fromLand;
// `to` is a treaty partner's land, and `from` isn't the same partner's: `partnerOf` is the ruleset's territory model. A
//  unit already on a partner's land (there when peace was made, or a border grew over it) can find its way about and
//  out, as `partnerCriteria`'s moves allow.
const toPartnersLand = (partnerOf) => (unit, to, from) => {
    const partner = partnerOf(unit, to);
    return (partner !== null &&
        (from === undefined || partnerOf(unit, from) !== partner));
};
exports.toPartnersLand = toPartnersLand;
// The tile is impassable.
const impassable = () => true;
exports.impassable = impassable;
//# sourceMappingURL=impassable.js.map