"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.treatyPartner = void 0;
const InteractionRegistry_1 = require("@civ-clone/core-diplomacy/InteractionRegistry");
const TileImprovementRegistry_1 = require("@civ-clone/core-tile-improvement/TileImprovementRegistry");
const WorkedTileRegistry_1 = require("@civ-clone/core-city/WorkedTileRegistry");
const Land_1 = require("@civ-clone/base-unit-type-land/Land");
const Naval_1 = require("@civ-clone/base-unit-type-naval/Naval");
const TileOwner_1 = require("@civ-clone/core-territory/TileOwner");
const NonCombatant_1 = require("@civ-clone/base-unit-trait-non-combatant/NonCombatant");
const Declarations_1 = require("@civ-clone/library-diplomacy/Declarations");
const traits_1 = require("@civ-clone/core-unit/traits");
/**
 * Whose land a tile is, among a unit's treaty partners, or `null`, for a land unit that isn't a `NonCombatant`. Moving
 * onto or pillaging such a tile breaks the treaty.
 *
 * A tile held as territory (core-territory, in a game with borders) is its holder's land, improved or not, sea as well
 * as land, and a ship trespasses on it as a land unit does. Any other
 * is land while one of the partner's cities works it and it has one of `improvements` on it (Civ1's territory model,
 * simplified), so a game without territory plays as it always has.
 */
const treatyPartner = (improvements, { holderOf = TileOwner_1.holderOf, interactionRegistry = InteractionRegistry_1.instance, tileImprovementRegistry = TileImprovementRegistry_1.instance, workedTileRegistry = WorkedTileRegistry_1.instance, } = {}) => (unit, tile) => {
    const onLand = (0, traits_1.isA)(unit, Land_1.default);
    if ((!onLand && !(0, traits_1.isA)(unit, Naval_1.default)) || unit.hasTrait(NonCombatant_1.default)) {
        return null;
    }
    const holder = holderOf(tile);
    // Without borders, a ship trespasses on nobody's.
    if (holder === null && !onLand) {
        return null;
    }
    const workedTile = holder === null ? workedTileRegistry.getByTile(tile) : null;
    if (holder === null && workedTile === null) {
        return null;
    }
    const partner = holder !== null && holder !== void 0 ? holder : workedTile.city().player();
    if (partner === unit.player() ||
        !interactionRegistry
            .getByPlayers(unit.player(), partner)
            .some((interaction) => interaction instanceof Declarations_1.Peace && interaction.active()) ||
        (holder === null &&
            !tileImprovementRegistry
                .getByTile(tile)
                .some((improvement) => improvements.some((Improvement) => improvement instanceof Improvement)))) {
        return null;
    }
    return partner;
};
exports.treatyPartner = treatyPartner;
exports.default = exports.treatyPartner;
//# sourceMappingURL=treatyPartner.js.map