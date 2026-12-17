import {
  InteractionRegistry,
  instance as interactionRegistryInstance,
} from '@civ-clone/core-diplomacy/InteractionRegistry';
import {
  TileImprovementRegistry,
  instance as tileImprovementRegistryInstance,
} from '@civ-clone/core-tile-improvement/TileImprovementRegistry';
import {
  WorkedTileRegistry,
  instance as workedTileRegistryInstance,
} from '@civ-clone/core-city/WorkedTileRegistry';
import Land from '@civ-clone/base-unit-type-land/Land';
import Naval from '@civ-clone/base-unit-type-naval/Naval';
import { holderOf as territoryHolderOf } from '@civ-clone/core-territory/TileOwner';
import NonCombatant from '@civ-clone/base-unit-trait-non-combatant/NonCombatant';
import { Peace } from '@civ-clone/library-diplomacy/Declarations';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import Unit from '@civ-clone/core-unit/Unit';
import { isA } from '@civ-clone/core-unit/traits';

export interface TreatyPartnerDependencies {
  // Who holds a tile as territory, `null` where nobody does (core-territory's `holderOf`).
  holderOf?: (tile: Tile) => Player | null;
  interactionRegistry?: InteractionRegistry;
  tileImprovementRegistry?: TileImprovementRegistry;
  workedTileRegistry?: WorkedTileRegistry;
}

/**
 * Whose land a tile is, among a unit's treaty partners, or `null`, for a land unit that isn't a `NonCombatant`. Moving
 * onto or pillaging such a tile breaks the treaty.
 *
 * A tile held as territory (core-territory, in a game with borders) is its holder's land, improved or not, sea as well
 * as land, and a ship trespasses on it as a land unit does. Any other
 * is land while one of the partner's cities works it and it has one of `improvements` on it (Civ1's territory model,
 * simplified), so a game without territory plays as it always has.
 */
export const treatyPartner =
  (
    improvements: (typeof TileImprovement)[],
    {
      holderOf = territoryHolderOf,
      interactionRegistry = interactionRegistryInstance,
      tileImprovementRegistry = tileImprovementRegistryInstance,
      workedTileRegistry = workedTileRegistryInstance,
    }: TreatyPartnerDependencies = {}
  ) =>
  (unit: Unit, tile: Tile): Player | null => {
    const onLand = isA(unit, Land);

    if ((!onLand && !isA(unit, Naval)) || unit.hasTrait(NonCombatant)) {
      return null;
    }

    const holder = holderOf(tile);

    // Without borders, a ship trespasses on nobody's.
    if (holder === null && !onLand) {
      return null;
    }

    const workedTile =
      holder === null ? workedTileRegistry.getByTile(tile) : null;

    if (holder === null && workedTile === null) {
      return null;
    }

    const partner = holder ?? workedTile!.city().player();

    if (
      partner === unit.player() ||
      !interactionRegistry
        .getByPlayers(unit.player(), partner)
        .some(
          (interaction): interaction is Peace =>
            interaction instanceof Peace && interaction.active()
        ) ||
      (holder === null &&
        !tileImprovementRegistry
          .getByTile(tile)
          .some((improvement: TileImprovement): boolean =>
            improvements.some(
              (Improvement: typeof TileImprovement): boolean =>
                improvement instanceof Improvement
            )
          ))
    ) {
      return null;
    }

    return partner;
  };

export default treatyPartner;
