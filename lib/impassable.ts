import { PartnerOf } from '@civ-clone/base-unit-action-rules/lib/criteria/partners';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import { holderOf as territoryHolderOf } from '@civ-clone/core-territory/TileOwner';
import Unit from '@civ-clone/core-unit/Unit';

// What a ruleset's `Impassable` rules ask, so that routes (a GoTo, a computer player's route) go round a treaty
//  partner's land and following one never breaks a treaty by accident.

// The step starts on land.
export const fromLand = (unit: Unit, to: Tile, from: Tile): boolean =>
  from.isLand();

// The step can trespass: one that starts on land, or one onto territory someone holds (core-territory), from sea or off a
//  ship as well.
export const canTrespass =
  (holderOf: (tile: Tile) => Player | null = territoryHolderOf) =>
  (unit: Unit, to: Tile, from: Tile): boolean =>
    from.isLand() || holderOf(to) !== null;

// `to` is a treaty partner's land: `partnerOf` is the ruleset's territory model. Where the step starts on territory
//  that partner holds (core-territory: a unit there when peace was made, or a border grew over it), it isn't, so the
//  unit can find its way about and out, as `partnerCriteria`'s moves allow. Only held territory: without borders,
//  nothing changes.
export const toPartnersLand =
  (
    partnerOf: PartnerOf,
    holderOf: (tile: Tile) => Player | null = territoryHolderOf
  ) =>
  (unit: Unit, to: Tile, from?: Tile): boolean => {
    const partner = partnerOf(unit, to);

    // A path finder asks with `from` as `to` for a step from a square the player doesn't know: that isn't a departure
    //  from the partner's land, so it doesn't open the way.
    return (
      partner !== null &&
      (from === undefined || from === to || holderOf(from) !== partner)
    );
  };

// The tile is impassable.
export const impassable = (): boolean => true;
