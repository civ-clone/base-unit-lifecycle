import { CityRegistry } from '@civ-clone/core-city/CityRegistry';
import { Engine } from '@civ-clone/core-engine/Engine';
import { RuleRegistry } from '@civ-clone/core-rule/RuleRegistry';
import { TransportRegistry } from '@civ-clone/core-unit-transport/TransportRegistry';
import { UnitImprovementRegistry } from '@civ-clone/core-unit-improvement/UnitImprovementRegistry';
import { UnitLossRegistry } from '@civ-clone/core-unit/UnitLossRegistry';
import { UnitPlayerActionType } from './playerAction';
import { UnitRegistry } from '@civ-clone/core-unit/UnitRegistry';
import { Turn } from '@civ-clone/core-turn-based-game/Turn';
import { SparesStack } from './defeated';
import Action from '@civ-clone/core-player/Rules/Action';
import Activate from '@civ-clone/core-unit/Rules/Activate';
import CanStow from '@civ-clone/core-unit-transport/Rules/CanStow';
import Created from '@civ-clone/core-unit/Rules/Created';
import Defeated from '@civ-clone/core-unit/Rules/Defeated';
import Destroyed from '@civ-clone/core-unit/Rules/Destroyed';
import ExpectedMovementCost from '@civ-clone/core-world-path/Rules/ExpectedMovementCost';
import ShortStepChance from '@civ-clone/core-world-path/Rules/ShortStepChance';
import Halted from '@civ-clone/base-unit-action-goto/Rules/Halted';
import Impassable from '@civ-clone/core-world-path/Rules/Impassable';
import LostAtSea from '@civ-clone/core-unit-transport/Rules/LostAtSea';
import Player from '@civ-clone/core-player/Player';
import PlayerAction from '@civ-clone/core-player/PlayerAction';
import Stowed from '@civ-clone/core-unit-transport/Rules/Stowed';
import Tile from '@civ-clone/core-world/Tile';
import Transferred from '@civ-clone/core-unit/Rules/Transferred';
import Unit from '@civ-clone/core-unit/Unit';
import UnitImprovement from '@civ-clone/core-unit-improvement/UnitImprovement';
import Unsupported from '@civ-clone/core-unit/Rules/Unsupported';
import ValidateMove from '@civ-clone/core-unit/Rules/ValidateMove';
export interface LifecycleDependencies {
  cityRegistry?: CityRegistry;
  engine?: Engine;
  randomNumberGenerator?: () => number;
  ruleRegistry?: RuleRegistry;
  transportRegistry?: TransportRegistry;
  turn?: Turn;
  unitImprovementRegistry?: UnitImprovementRegistry;
  unitLossRegistry?: UnitLossRegistry;
  unitRegistry?: UnitRegistry;
}
export interface LifecycleBaseOptions {
  ActiveUnit: UnitPlayerActionType<PlayerAction>;
  InactiveUnit: UnitPlayerActionType<PlayerAction>;
  removedOnActivate: (typeof UnitImprovement)[];
  stowable: (typeof Unit)[];
  partnerOf?: (unit: Unit, tile: Tile) => Player | null;
  losesCargo?: (transport: Unit) => boolean;
  sparesStack?: SparesStack;
}
/**
 * How a unit short of a step's moves fares: Civ1's `shortfallFactor` (`spendShort`), or a ruleset's own `shortStep`,
 *  which then needs no factor.
 */
export type LifecycleOptions = LifecycleBaseOptions &
  (
    | {
        shortfallFactor: number;
        shortStep?: undefined;
      }
    | {
        shortfallFactor?: number;
        shortStep: ShortStep;
      }
  );
/**
 * A ruleset's own short step: whether `unit`, with `remaining` of its `movement` moves, gets onto a square costing
 *  `cost` (one draw of `randomNumberGenerator` at most), and what such a step is worth on average to route planning.
 *  The unit's moves are spent either way. `chance` is how likely `succeeds` is, from 0 to 1, without a draw, for
 *  estimating a route's turns (civ-clone/web-renderer#2290). Give one whenever `succeeds` can fail: with none, no
 *  `ShortStepChance` rule is registered, and an estimate takes every short step as certain.
 */
export interface ShortStep {
  succeeds: (
    unit: Unit,
    remaining: number,
    movement: number,
    cost: number,
    randomNumberGenerator: () => number
  ) => boolean;
  expectedCost: (movement: number, cost: number) => number;
  chance?: (
    unit: Unit,
    remaining: number,
    movement: number,
    cost: number
  ) => number;
}
/**
 * A ruleset's unit lifecycle rules, by the rule type they are, in the order each type's rules run. Their ids are
 * `<prefix>:unit/<type>/<name>` (`<prefix>:player/action/<name>` for the player actions), as civ1-unit's are, so a
 * ruleset registers each list where it wants it and keeps the ids another package may name.
 */
export declare const lifecycleRules: (
  prefix: string,
  {
    cityRegistry,
    engine,
    randomNumberGenerator,
    ruleRegistry,
    transportRegistry,
    turn,
    unitImprovementRegistry,
    unitLossRegistry,
    unitRegistry,
  }: LifecycleDependencies,
  {
    ActiveUnit,
    InactiveUnit,
    removedOnActivate,
    stowable,
    partnerOf,
    losesCargo,
    shortfallFactor,
    shortStep,
    sparesStack,
  }: LifecycleOptions
) => {
  activate: Activate[];
  canStow: CanStow[];
  created: Created[];
  defeated: Defeated[];
  destroyed: Destroyed[];
  expectedMovementCost: ExpectedMovementCost[];
  shortStepChance: ShortStepChance[];
  halted: Halted[];
  impassable: Impassable[];
  lostAtSea: LostAtSea[];
  playerAction: Action[];
  stowed: Stowed[];
  transferred: Transferred[];
  unsupported: Unsupported[];
  validateMove: ValidateMove[];
};
export type LifecycleRules = ReturnType<typeof lifecycleRules>;
export default lifecycleRules;
