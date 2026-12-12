"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.impassable = exports.toPartnersLand = exports.fromLand = void 0;
const TileOwner_1 = require("@civ-clone/core-territory/TileOwner");
// What a ruleset's `Impassable` rules ask, so that routes (a GoTo, a computer player's route) go round a treaty
//  partner's land and following one never breaks a treaty by accident.
// The step starts on land.
const fromLand = (unit, to, from) => from.isLand();
exports.fromLand = fromLand;
// `to` is a treaty partner's land: `partnerOf` is the ruleset's territory model. Where the step starts on territory
//  that partner holds (core-territory: a unit there when peace was made, or a border grew over it), it isn't, so the
//  unit can find its way about and out, as `partnerCriteria`'s moves allow. Only held territory: without borders,
//  nothing changes.
const toPartnersLand = (partnerOf, holderOf = TileOwner_1.holderOf) => (unit, to, from) => {
    const partner = partnerOf(unit, to);
    return (partner !== null && (from === undefined || holderOf(from) !== partner));
};
exports.toPartnersLand = toPartnersLand;
// The tile is impassable.
const impassable = () => true;
exports.impassable = impassable;
//# sourceMappingURL=impassable.js.map