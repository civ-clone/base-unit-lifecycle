"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.impassable = exports.toPartnersLand = exports.canTrespass = exports.fromLand = void 0;
const TileOwner_1 = require("@civ-clone/core-territory/TileOwner");
// What a ruleset's `Impassable` rules ask, so that routes (a GoTo, a computer player's route) go round a treaty
//  partner's land and following one never breaks a treaty by accident.
// The step starts on land.
const fromLand = (unit, to, from) => from.isLand();
exports.fromLand = fromLand;
// The step can trespass: one that starts on land, or one onto territory someone holds (core-territory), from sea or off a
//  ship as well.
const canTrespass = (holderOf = TileOwner_1.holderOf) => (unit, to, from) => from.isLand() || holderOf(to) !== null;
exports.canTrespass = canTrespass;
// `to` is a treaty partner's land: `partnerOf` is the ruleset's territory model. Where the step starts on territory
//  that partner holds (core-territory: a unit there when peace was made, or a border grew over it), it isn't, so the
//  unit can find its way about and out, as `partnerCriteria`'s moves allow. Only held territory: without borders,
//  nothing changes.
const toPartnersLand = (partnerOf, holderOf = TileOwner_1.holderOf) => (unit, to, from) => {
    const partner = partnerOf(unit, to);
    // A path finder asks with `from` as `to` for a step from a square the player doesn't know: that isn't a departure
    //  from the partner's land, so it doesn't open the way.
    return (partner !== null &&
        (from === undefined || from === to || holderOf(from) !== partner));
};
exports.toPartnersLand = toPartnersLand;
// The tile is impassable.
const impassable = () => true;
exports.impassable = impassable;
//# sourceMappingURL=impassable.js.map