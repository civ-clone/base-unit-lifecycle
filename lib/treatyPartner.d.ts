import { InteractionRegistry } from '@civ-clone/core-diplomacy/InteractionRegistry';
import { TileImprovementRegistry } from '@civ-clone/core-tile-improvement/TileImprovementRegistry';
import { WorkedTileRegistry } from '@civ-clone/core-city/WorkedTileRegistry';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import Unit from '@civ-clone/core-unit/Unit';
export interface TreatyPartnerDependencies {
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
export declare const treatyPartner: (
  improvements: (typeof TileImprovement)[],
  {
    holderOf,
    interactionRegistry,
    tileImprovementRegistry,
    workedTileRegistry,
  }?: TreatyPartnerDependencies
) => (unit: Unit, tile: Tile) => Player | null;
export default treatyPartner;
