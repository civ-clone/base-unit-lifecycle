import * as fs from 'fs';
import * as path from 'path';
import AttackEndsTurn from '@civ-clone/base-unit-trait-attack-ends-turn/AttackEndsTurn';
import CoastBound from '@civ-clone/base-unit-trait-coast-bound/CoastBound';
import Air from '@civ-clone/base-unit-type-air/Air';
import Destroyed from '@civ-clone/core-unit/Rules/Destroyed';
import Effect from '@civ-clone/core-rule/Effect';
import Engine from '@civ-clone/core-engine/Engine';
import { High } from '@civ-clone/core-rule/Priorities';
import Land from '@civ-clone/base-unit-type-land/Land';
import Naval from '@civ-clone/base-unit-type-naval/Naval';
import { Peace } from '@civ-clone/library-diplomacy/Declarations';
import Player from '@civ-clone/core-player/Player';
import PlayerAction from '@civ-clone/core-player/PlayerAction';
import Rule from '@civ-clone/core-rule/Rule';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import TransportManifest from '@civ-clone/core-unit-transport/TransportManifest';
import TransportRegistry from '@civ-clone/core-unit-transport/TransportRegistry';
import Turn from '@civ-clone/core-turn-based-game/Turn';
import UnitRegistry from '@civ-clone/core-unit/UnitRegistry';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import Unit from '@civ-clone/core-unit/Unit';
import UnitImprovement from '@civ-clone/core-unit-improvement/UnitImprovement';
import UnitImprovementRegistry from '@civ-clone/core-unit-improvement/UnitImprovementRegistry';
import UnitLossRegistry from '@civ-clone/core-unit/UnitLossRegistry';
import detonatedRules, { protectedByCityWithin } from '../lib/detonatedRules';
import diplomatRules from '../lib/diplomatRules';
import { expect } from 'chai';
import lifecycleRules from '../lib/lifecycleRules';
import movedRules, { adjacentToLand } from '../lib/movedRules';
import treatyPartner from '../lib/treatyPartner';

// civ1-unit 0.1.40's own rules (835709d), dumped from its compiled `getRules`: id, rule type, priority and how many
//  criteria each has, in order. The assemblers with civ1-unit's prefix and options must give exactly these, so that
//  civ1-unit can adopt them later without a single rule moving (R2b). Since then `moved/move-cargo` has lost its
//  `hasCargo` criterion in both (civ-clone/civ1-unit#88, civ-clone/web-renderer#1937).
const civ1: Record<string, [string, string, number, number][]> = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'tests/fixtures/civ1-unit-rules.json'),
    'utf8'
  )
);

const fingerprint = (
  rules: Rule<any, any>[]
): [string, string, number, number][] =>
  rules.map((rule: Rule<any, any>) => [
    rule.id() as string,
    rule.constructor.name,
    rule.priority().value(),
    (
      (rule as unknown as { _criteria?: { _criteria: unknown[] } })._criteria
        ?._criteria ?? []
    ).length,
  ]);

// Stand-ins named as civ1-unit's classes are, since a rule id carries the class's name.
class Fortified extends UnitImprovement {}
class ActiveUnit extends PlayerAction {}
class InactiveUnit extends PlayerAction {}
class Move {}
class Disembark extends Move {}
class Attack {}
class SneakAttack extends Attack {}
class SneakMove extends Move {}
class SneakPillage {}
class Pollution extends TileImprovement {}

const lifecycle = lifecycleRules(
  'civ1-unit',
  {},
  {
    ActiveUnit: ActiveUnit as never,
    InactiveUnit: InactiveUnit as never,
    removedOnActivate: [Fortified],
    stowable: [Land, Air],
    partnerOf: (): Player | null => null,
    shortfallFactor: 0.5,
  }
);

describe('lifecycleRules', (): void => {
  (
    [
      ['Rules/Unit/activate', lifecycle.activate],
      ['Rules/Unit/canStow', lifecycle.canStow],
      ['Rules/Unit/created', lifecycle.created],
      ['Rules/Unit/defeated', lifecycle.defeated],
      ['Rules/Unit/destroyed', lifecycle.destroyed],
      ['Rules/Unit/expectedMovementCost', lifecycle.expectedMovementCost],
      ['Rules/Unit/halted', lifecycle.halted],
      ['Rules/Unit/impassable', lifecycle.impassable],
      ['Rules/Unit/lostAtSea', lifecycle.lostAtSea],
      ['Rules/Player/action', lifecycle.playerAction],
      ['Rules/Unit/stowed', lifecycle.stowed],
      ['Rules/Unit/unsupported', lifecycle.unsupported],
      ['Rules/Unit/validateMove', lifecycle.validateMove],
    ] as [string, Rule<any, any>[]][]
  ).forEach(([file, rules]): void => {
    it(`gives civ1-unit's ${file} rules, in order`, (): void => {
      expect(fingerprint(rules)).to.deep.equal(civ1[file]);
    });
  });

  it("gives civ1-unit's transferred/emit, after which civ1-unit keeps its own start-afresh rule", (): void => {
    expect(fingerprint(lifecycle.transferred)).to.deep.equal(
      civ1['Rules/Unit/transferred'].filter(([id]) => id.endsWith('/emit'))
    );
  });

  it('makes no impassable rule without a partnerOf', (): void => {
    const rules = lifecycleRules(
      'game',
      {},
      {
        ActiveUnit: ActiveUnit as never,
        InactiveUnit: InactiveUnit as never,
        removedOnActivate: [],
        stowable: [],
        shortfallFactor: 0.5,
      }
    );

    expect(rules.impassable).to.deep.equal([]);
    expect(rules.created[0].id()).to.equal('game:unit/created/register');
    expect(rules.canStow).to.deep.equal([]);
    expect(rules.activate).to.length(2);
  });

  it('spares the stack where sparesStack says so, with one criterion more, and only then', (): void => {
    const city = {},
      fort = {},
      open = {},
      cityRegistry = {
        getByTile: (tile: any) => (tile === city ? {} : null),
      } as any,
      units = new Map<any, Unit[]>(),
      unitRegistry = {
        getByTile: (tile: any): Unit[] => units.get(tile) ?? [],
      } as any,
      player = {},
      by = { player: () => ({}) } as unknown as Unit,
      defender = (tile: any): Unit => {
        const unit = { tile: () => tile, player: () => player } as any,
          friend = { tile: () => tile, player: () => player } as any;

        units.set(tile, [unit, friend]);

        return unit;
      },
      destroyStackRule = (sparesStack?: (tile: Tile, unit: Unit) => boolean) =>
        lifecycleRules(
          'game',
          { cityRegistry, unitRegistry },
          {
            ActiveUnit: ActiveUnit as never,
            InactiveUnit: InactiveUnit as never,
            removedOnActivate: [],
            stowable: [],
            shortfallFactor: 0.5,
            sparesStack,
          }
        ).defeated[1],
      plain = destroyStackRule(),
      sparing = destroyStackRule((tile: Tile): boolean => tile === fort);

    expect(fingerprint([plain])[0][3]).to.equal(3);
    expect(fingerprint([sparing])[0][3]).to.equal(4);
    expect(sparing.id()).to.equal(plain.id());

    expect(plain.validate(defender(open), by)).to.true;
    expect(plain.validate(defender(fort), by)).to.true;
    expect(plain.validate(defender(city), by)).to.false;

    expect(sparing.validate(defender(open), by)).to.true;
    expect(sparing.validate(defender(fort), by)).to.false;
    expect(sparing.validate(defender(city), by)).to.false;
  });

  it('prices a long step with the given shortfall factor', (): void => {
    const [rule] = lifecycleRules(
      'game',
      {},
      {
        ActiveUnit: ActiveUnit as never,
        InactiveUnit: InactiveUnit as never,
        removedOnActivate: [],
        stowable: [],
        shortfallFactor: 0.25,
      }
    ).expectedMovementCost;

    // max(m, c × factor): 3 moves, a step costing 20.
    expect(rule.process(null, 20, 3)).to.equal(5);
    expect(rule.validate(null, 20, 0)).to.false;
  });

  // civ-clone/web-renderer#2290: how likely `spendShort` is, for estimating a route's turns.
  it('says how likely a short step is with the given shortfall factor', (): void => {
    const [rule] = lifecycle.shortStepChance;

    expect(rule.id()).to.equal('civ1-unit:unit/short-step-chance/shortfall');
    // remaining / (cost × ½), at most 1: one move onto Mountains (3), a third of one, and two moves onto Hills (2).
    expect(rule.process(null, 1, 1, 3)).to.be.closeTo(2 / 3, 1e-9);
    expect(rule.process(null, 1 / 3, 1, 3)).to.be.closeTo(2 / 9, 1e-9);
    expect(rule.process(null, 1, 2, 2)).to.equal(1);
  });
});

describe('movedRules', (): void => {
  const options = {
    Move: Move as never,
    Disembark: Disembark as never,
    attacks: [Attack, SneakAttack] as never[],
    noVendetta: [SneakMove, SneakPillage] as never[],
    coastBoundLoss: 0.5,
  };

  it("gives civ1-unit's Rules/Unit/moved rules, in order", (): void => {
    expect(fingerprint(movedRules('civ1-unit', {}, options))).to.deep.equal(
      civ1['Rules/Unit/moved']
    );
  });

  it('ends the turn of a unit that AttackEndsTurn after any of the given attacks only', (): void => {
    const rule = movedRules('game', {}, options).find((rule) =>
        rule.id()!.endsWith('/bomber/end-turn-after-attack')
      )!,
      bomber = {
        hasTrait: (Trait: unknown): boolean => Trait === AttackEndsTurn,
      },
      fighter = { hasTrait: (): boolean => false };

    expect(rule.validate(bomber, new Attack())).to.true;
    expect(rule.validate(bomber, new SneakAttack())).to.true;
    expect(rule.validate(bomber, new Move())).to.false;
    expect(rule.validate(fighter, new Attack())).to.false;
  });

  it('loses a CoastBound unit out of sight of land at the given odds', (): void => {
    const rules = (draw: number) =>
        movedRules(
          'game',
          { randomNumberGenerator: (): number => draw },
          { ...options, coastBoundLoss: 0.25 }
        ).find((rule) => rule.id()!.endsWith('/trireme-lost-at-sea'))!,
      unit = (coast: boolean) => ({
        hasTrait: (Trait: unknown): boolean => Trait === CoastBound,
        moves: () => ({ value: (): number => 0 }),
        tile: () => ({ isCoast: (): boolean => coast }),
      });

    expect(rules(0.25).validate(unit(false))).to.true;
    expect(rules(0.26).validate(unit(false))).to.false;
    expect(rules(0).validate(unit(true))).to.false;
  });

  // Civ2's odds (survey-units §5, `unit_move_dir_trireme_loss`): lost 1 time in N, N = 2, ×2 with Seafaring, ×2 again
  //  with Navigation; never with the Lighthouse.
  it("takes the odds as a function of the unit and the tile it ended on, and draws nothing when they're 0", (): void => {
    const asked: unknown[][] = [],
      draws: number[] = [],
      odds = (unit: { n: number }, tile: unknown): number => {
        asked.push([unit, tile]);

        return unit.n === 0 ? 0 : 1 / unit.n;
      },
      rule = (draw: number) =>
        movedRules(
          'game',
          {
            randomNumberGenerator: (): number => {
              draws.push(draw);

              return draw;
            },
          },
          { ...options, coastBoundLoss: odds as never }
        ).find((rule) => rule.id()!.endsWith('/trireme-lost-at-sea'))!,
      sea = { isCoast: (): boolean => false },
      // N: 2 with neither advance, 4 with Seafaring, 8 with Navigation too, 0 for the Lighthouse's "never".
      trireme = (n: number) => ({
        n,
        hasTrait: (Trait: unknown): boolean => Trait === CoastBound,
        moves: () => ({ value: (): number => 0 }),
        tile: () => sea,
      });

    expect(rule(0.5).validate(trireme(2))).to.true;
    expect(rule(0.51).validate(trireme(2))).to.false;
    expect(rule(0.25).validate(trireme(4))).to.true;
    expect(rule(0.26).validate(trireme(4))).to.false;
    expect(rule(0.125).validate(trireme(8))).to.true;
    expect(rule(0.13).validate(trireme(8))).to.false;
    expect(asked.every(([, tile]) => tile === sea)).to.true;
    expect(draws).to.have.length(6);

    // The Lighthouse: never lost, even on a draw of 0, and nothing is drawn.
    expect(rule(0).validate(trireme(0))).to.false;
    expect(draws).to.have.length(6);
  });

  it('draws once for a number, as civ1-unit does, and only for a unit out of sight of land', (): void => {
    let draws = 0;

    const rule = movedRules(
        'game',
        {
          randomNumberGenerator: (): number => {
            draws += 1;

            return 0.9;
          },
        },
        options
      ).find((rule) => rule.id()!.endsWith('/trireme-lost-at-sea'))!,
      unit = (coast: boolean) => ({
        hasTrait: (Trait: unknown): boolean => Trait === CoastBound,
        moves: () => ({ value: (): number => 0 }),
        tile: () => ({ isCoast: (): boolean => coast }),
      });

    expect(rule.validate(unit(true))).to.false;
    expect(draws).to.equal(0);
    expect(rule.validate(unit(false))).to.false;
    expect(draws).to.equal(1);
  });

  it('asks nearLand whether a unit is in sight of land, instead of whether its tile is on the coast', (): void => {
    const near = new Set<unknown>(),
      rule = movedRules(
        'game',
        { randomNumberGenerator: (): number => 0 },
        { ...options, nearLand: (tile: Tile): boolean => near.has(tile) }
      ).find((rule) => rule.id()!.endsWith('/trireme-lost-at-sea'))!,
      // `isCoast` says otherwise each time, so only `nearLand` can decide.
      tile = { isCoast: (): boolean => near.size === 0 },
      unit = {
        hasTrait: (Trait: unknown): boolean => Trait === CoastBound,
        moves: () => ({ value: (): number => 0 }),
        tile: () => tile,
      };

    expect(rule.validate(unit)).to.true;
    near.add(tile);
    expect(rule.validate(unit)).to.false;
  });

  it('is in sight of land, as Civ2 asks, on land or beside it (survey-units §5: any of the 9 tiles)', (): void => {
    const square = (land: boolean, neighbours: boolean[] = []) =>
      ({
        isLand: (): boolean => land,
        getNeighbours: () => neighbours.map((land) => square(land)),
      } as unknown as Tile);

    expect(adjacentToLand(square(true))).to.true;
    expect(adjacentToLand(square(false, [false, false, true]))).to.true;
    expect(adjacentToLand(square(false, Array(8).fill(false)))).to.false;
  });
});

describe('detonatedRules', (): void => {
  // Civ2 (survey-units §2.1, `unit_nuclear_attack`): any SDI Defense city of another civ within distance 3 of the
  //  target stops the attack. Civ2's distance is its own `map_distance`, which civ2 passes as `distance`.
  it('is vetoed by a city within the radius that protects the target from the unit', (): void => {
    const target = {
        distanceFrom: (tile: { at: number }): number => tile.at,
      } as unknown as Tile,
      city = (at: number, sdi: boolean, owner: string) => ({
        at,
        sdi,
        player: () => owner,
        tile: () => ({ at }),
      }),
      cities: ReturnType<typeof city>[] = [],
      vetoes = protectedByCityWithin(
        { entries: () => cities } as never,
        3,
        (city: any, unit: any): boolean =>
          city.sdi && city.player() !== unit.player()
      ),
      unit = { player: () => 'us' } as unknown as Unit;

    expect(vetoes(unit, target)).to.false;

    cities.push(
      city(4, true, 'them'),
      city(2, false, 'them'),
      city(1, true, 'us')
    );
    expect(vetoes(unit, target)).to.false;

    cities.push(city(3, true, 'them'));
    expect(vetoes(unit, target)).to.true;
  });

  it("measures with the ruleset's own distance when given one", (): void => {
    const asked: unknown[][] = [],
      target = {
        distanceFrom: (): number => {
          throw new Error('the default distance was used');
        },
      } as unknown as Tile,
      near = { name: 'near' },
      far = { name: 'far' },
      city = (tile: unknown) => ({ tile: () => tile }),
      cities = [city(far)],
      // As Civ2's `map_distance` might put a city 3 moves away that straight-line distance puts further.
      distance = (from: Tile, to: Tile): number => {
        asked.push([from, to]);

        return to === (near as unknown) ? 3 : 4;
      },
      vetoes = protectedByCityWithin(
        { entries: () => cities } as never,
        3,
        (): boolean => true,
        distance
      ),
      unit = {} as Unit;

    expect(vetoes(unit, target)).to.false;
    cities.push(city(near));
    expect(vetoes(unit, target)).to.true;
    expect(asked[0]).to.deep.equal([target, far]);
  });

  it("gives civ1-unit's Rules/Unit/detonated rules, in order", (): void => {
    expect(
      fingerprint(
        detonatedRules(
          'civ1-unit',
          {},
          {
            sparesUnits: (): boolean => false,
            Pollution: Pollution as never,
            falloutChance: 2 / 3,
          }
        )
      )
    ).to.deep.equal(civ1['Rules/Unit/detonated']);
  });

  it('pollutes land at the given odds, and spares the units sparesUnits keeps', (): void => {
    const built: Tile[] = [],
      destroyed: unknown[] = [],
      spared: unknown[] = [],
      land = (name: string) =>
        ({ name, isLand: (): boolean => true } as unknown as Tile),
      centre = Object.assign(land('centre'), {
        getNeighbours: (): Tile[] => [land('a'), land('b')],
      }),
      draws = [0.1, 0.9, 0.2],
      city = { name: 'city' },
      rules = detonatedRules(
        'game',
        {
          cityRegistry: {
            getByTile: (tile: { name: string }) =>
              tile.name === 'a' ? city : null,
          } as never,
          engine: {
            emit: (event: string, ...args: unknown[]): void => {
              if (event === 'city:sdi-protected') {
                spared.push(args[0]);
              }
            },
          } as never,
          randomNumberGenerator: (): number => draws.shift()!,
          ruleRegistry: {
            process: (Type: unknown, unit: unknown): void => {
              destroyed.push(unit);
            },
          } as never,
          tileImprovementRegistry: { getByTile: () => [] } as never,
          unitRegistry: {
            getByTile: (tile: { name: string }) => [
              { tile, destroyed: (): boolean => false },
            ],
          } as never,
        },
        {
          sparesUnits: (candidate): boolean => candidate === (city as never),
          Pollution: class {
            constructor(tile: Tile) {
              built.push(tile);
            }
          } as never,
          falloutChance: 0.5,
        }
      ),
      attacker = { player: (): null => null } as unknown as Unit;

    rules
      .find((rule) => rule.id() === 'game:unit/detonated/destroy-units')!
      .process(attacker, centre);
    rules
      .find((rule) => rule.id() === 'game:unit/detonated/fallout')!
      .process(attacker, centre);

    expect(spared).to.deep.equal([city]);
    expect(destroyed).to.length(2);
    // Square a has the city; of centre and b, centre draws 0.1 (polluted) and b draws 0.9 (not).
    expect(
      built.map((tile) => (tile as unknown as { name: string }).name)
    ).to.deep.equal(['centre']);
  });
});

describe("a unit's destruction", (): void => {
  // Every rule's criteria are checked before any effect runs, and losing a unit can defeat its player, whose units are
  //  then taken off their ships before the rule that takes this one off runs (civ-clone/web-renderer#2235).
  it('finishes when the unit left its transport after the rules were asked whether it was aboard', (): void => {
    const ruleRegistry = new RuleRegistry(),
      transportRegistry = new TransportRegistry(),
      player = new Player(ruleRegistry),
      ship = new Naval(null, player, null as never, ruleRegistry),
      cargo = new Land(null, player, null as never, ruleRegistry),
      ran: string[] = [];

    transportRegistry.register(
      new TransportManifest(ship as never, cargo, null as never)
    );
    ruleRegistry.register(
      new Destroyed(
        new High(),
        new Effect((): void =>
          transportRegistry.unregister(transportRegistry.getByUnit(cargo))
        )
      ),
      ...lifecycleRules(
        'game',
        {
          engine: new Engine(),
          ruleRegistry,
          transportRegistry,
          unitImprovementRegistry: new UnitImprovementRegistry(),
          unitLossRegistry: new UnitLossRegistry(),
          unitRegistry: new UnitRegistry(),
        },
        {
          ActiveUnit: ActiveUnit as never,
          InactiveUnit: InactiveUnit as never,
          removedOnActivate: [],
          stowable: [Land],
          shortfallFactor: 1,
        }
      ).destroyed,
      new Destroyed(
        new Effect((): void => {
          ran.push('after');
        })
      )
    );

    cargo.destroy(new Player(ruleRegistry));

    expect(cargo.destroyed()).to.equal(true);
    expect(transportRegistry.length).to.equal(0);
    expect(ran).to.deep.equal(['after']);
  });
});

describe('treatyPartner', (): void => {
  class Road extends TileImprovement {}
  class Farm extends TileImprovement {}

  it('is the partner working an improved tile, for a land unit that fights', (): void => {
    const me = { name: 'me' },
      them = { name: 'them' },
      unit = (fights: boolean, domain: typeof Unit = Land) =>
        Object.assign(Object.create(domain.prototype), {
          hasTrait: (): boolean => !fights,
          player: () => me,
        }),
      partnerOf = (improvement: TileImprovement | null, atPeace = true) =>
        treatyPartner([Road], {
          interactionRegistry: {
            getByPlayers: () => [
              Object.assign(Object.create(Peace.prototype), {
                active: (): boolean => atPeace,
              }),
            ],
          } as never,
          tileImprovementRegistry: {
            getByTile: () => (improvement ? [improvement] : []),
          } as never,
          workedTileRegistry: {
            getByTile: () => ({ city: () => ({ player: () => them }) }),
          } as never,
        });

    const road = Object.create(Road.prototype),
      farm = Object.create(Farm.prototype),
      tile = {} as Tile;

    expect(partnerOf(road)(unit(true), tile)).to.equal(them);
    expect(partnerOf(farm)(unit(true), tile)).to.null;
    expect(partnerOf(null)(unit(true), tile)).to.null;
    expect(partnerOf(road, false)(unit(true), tile)).to.null;
    expect(partnerOf(road)(unit(false), tile)).to.null;
    expect(partnerOf(road)(unit(true, Air), tile)).to.null;
  });

  it("is the partner holding a tile as territory, improved, worked or not, and the old model's where nobody holds it", (): void => {
    const me = { name: 'me' },
      them = { name: 'them' },
      worker = { name: 'worker' },
      unit = (fights: boolean, domain: typeof Unit = Land) =>
        Object.assign(Object.create(domain.prototype), {
          hasTrait: (): boolean => !fights,
          player: () => me,
        }),
      held = {} as Tile,
      free = {} as Tile,
      road = Object.create(Road.prototype),
      partnerOf = (
        holder: object | null,
        improvement: TileImprovement | null,
        atPeace = true
      ) =>
        treatyPartner([Road], {
          holderOf: (tile: Tile) => (tile === held ? (holder as never) : null),
          interactionRegistry: {
            getByPlayers: () => [
              Object.assign(Object.create(Peace.prototype), {
                active: (): boolean => atPeace,
              }),
            ],
          } as never,
          tileImprovementRegistry: {
            getByTile: () => (improvement ? [improvement] : []),
          } as never,
          workedTileRegistry: {
            getByTile: () => ({ city: () => ({ player: () => worker }) }),
          } as never,
        });

    // Held: the holder's, with no improvement, whoever works it.
    expect(partnerOf(them, null)(unit(true), held)).to.equal(them);
    expect(partnerOf(them, null, false)(unit(true), held)).to.null;
    expect(partnerOf(me, road)(unit(true), held)).to.null;
    expect(partnerOf(them, null)(unit(false), held)).to.null;
    // A ship's as a land unit's where it's held, and an aircraft's never.
    expect(partnerOf(them, null)(unit(true, Naval), held)).to.equal(them);
    expect(partnerOf(them, null, false)(unit(true, Naval), held)).to.null;
    expect(partnerOf(them, null)(unit(true, Air), held)).to.null;
    expect(partnerOf(them, road)(unit(true, Naval), free)).to.null;
    // Not held: whoever works it, improved, as before.
    expect(partnerOf(them, road)(unit(true), free)).to.equal(worker);
    expect(partnerOf(them, null)(unit(true), free)).to.null;
  });
});

describe('diplomatRules', (): void => {
  it("gives civ1-unit's embassy, investigation and meeting rules, which come first in its Rules/Unit/diplomat", (): void => {
    const rules = diplomatRules('civ1-unit', {});

    expect(
      fingerprint([
        ...rules.embassyEstablished,
        ...rules.cityInvestigated,
        ...rules.leaderMet,
      ])
    ).to.deep.equal(civ1['Rules/Unit/diplomat'].slice(0, 3));
  });

  it("registers an embassy for the Diplomat's player, and a meeting ends its turn", (): void => {
    const registered: unknown[] = [],
      events: string[] = [],
      me = {},
      them = {},
      rules = diplomatRules('game', {
        engine: { emit: (event: string) => events.push(event) } as never,
        interactionRegistry: {
          register: (interaction: unknown) => registered.push(interaction),
        } as never,
      });
    let moves = 1;
    const unit = {
      player: () => me,
      moves: () => ({ set: (value: number) => (moves = value) }),
    };

    rules.embassyEstablished[0].process(unit, { player: () => them });
    rules.leaderMet[0].process(unit, them);

    expect(registered).to.length(1);
    const [embassy] = registered as { holder(): unknown; host(): unknown }[];

    expect([embassy.holder(), embassy.host()]).to.deep.equal([me, them]);
    expect(moves).to.equal(0);
    expect(events).to.deep.equal([
      'player:embassy-established',
      'player:meet-with-leader',
    ]);
  });
});

describe('lifecycleRules, a short step of the ruleset’s own', (): void => {
  it('decides a short step and prices it with `shortStep`, spending the moves', (): void => {
    const calls: unknown[][] = [],
      rules = lifecycleRules(
        'game',
        { randomNumberGenerator: (): number => 0.25 },
        {
          ActiveUnit: ActiveUnit as never,
          InactiveUnit: InactiveUnit as never,
          removedOnActivate: [],
          stowable: [],
          shortStep: {
            succeeds: (unit, remaining, movement, cost, rng) => {
              calls.push([remaining, movement, cost, rng()]);

              return remaining === movement;
            },
            expectedCost: (movement: number) => movement,
          },
        }
      ),
      [, short] = rules.validateMove,
      [expected] = rules.expectedMovementCost;
    let moves = 1;
    const unit = {
      moves: () => ({
        value: () => moves,
        set: (value: number) => (moves = value),
      }),
      movement: () => ({ value: () => 1 }),
    };

    expect(short.process(unit, 3)).to.true;
    expect(moves).to.equal(0);
    expect(calls).to.deep.equal([[1, 1, 3, 0.25]]);
    expect(expected.process(null, 20, 3)).to.equal(3);
    // No `chance`, so nothing says how likely a short step is.
    expect(rules.shortStepChance).to.deep.equal([]);
  });

  it('says how likely a short step is with `shortStep.chance`', (): void => {
    const [rule] = lifecycleRules(
      'game',
      {},
      {
        ActiveUnit: ActiveUnit as never,
        InactiveUnit: InactiveUnit as never,
        removedOnActivate: [],
        stowable: [],
        shortStep: {
          succeeds: () => true,
          expectedCost: (movement: number) => movement,
          chance: (unit, remaining, movement, cost) =>
            remaining >= movement ? 1 : remaining / cost,
        },
      }
    ).shortStepChance;

    expect(rule.process(null, 1 / 3, 1, 3)).to.be.closeTo(1 / 9, 1e-9);
    expect(rule.process(null, 1, 1, 3)).to.equal(1);
  });
});

describe('detonatedRules, vetoed', (): void => {
  it('does nothing over a square the ruleset vetoes, but still tells the client', (): void => {
    let asked = 0;
    const events: string[] = [],
      touched: string[] = [],
      rules = detonatedRules(
        'game',
        {
          cityRegistry: {
            getByTile: () => {
              touched.push('city');

              return null;
            },
          } as never,
          engine: { emit: (event: string) => events.push(event) } as never,
          unitRegistry: { getByTile: () => [] } as never,
          tileImprovementRegistry: { getByTile: () => [] } as never,
        },
        {
          sparesUnits: () => false,
          Pollution: Pollution as never,
          falloutChance: 1,
          vetoes: () => {
            asked++;

            return true;
          },
        }
      ),
      tile = { getNeighbours: () => [], isLand: () => true },
      attacker = { player: () => null };

    rules.forEach((rule) => rule.process(attacker, tile));

    expect(events).to.deep.equal(['unit:nuclear-detonation']);
    expect(touched).to.deep.equal([]);
    expect(asked).to.equal(1);
  });
});

describe('detonatedRules, with units that may survive', (): void => {
  const destroyed = (unitChance?: number): [number, number] => {
    let drawn = 0,
      lost = 0;
    const rolls = [0.2, 0.7],
      units = [0, 1].map(() => ({ destroyed: () => false })),
      [, destroy] = detonatedRules(
        'game',
        {
          cityRegistry: { getByTile: () => null } as never,
          engine: { emit: () => undefined } as never,
          randomNumberGenerator: () => rolls[drawn++],
          ruleRegistry: { process: () => lost++ } as never,
          unitRegistry: { getByTile: () => units } as never,
        },
        {
          sparesUnits: () => false,
          Pollution: Pollution as never,
          falloutChance: 1,
          unitChance,
        }
      );

    destroy.process(
      { player: () => null } as never,
      { getNeighbours: () => [] } as never
    );

    return [lost, drawn];
  };

  it('destroys each on the chance given, and every one, drawing nothing, without it', (): void => {
    // The rolls are 0.2 and 0.7.
    expect(destroyed(0.1)).to.deep.equal([0, 2]);
    expect(destroyed(0.5)).to.deep.equal([1, 2]);
    expect(destroyed(0.9)).to.deep.equal([2, 2]);
    expect(destroyed()).to.deep.equal([2, 0]);
  });
});

describe('lifecycleRules: stowed', (): void => {
  it("puts the unit to sleep with the game's own rule registry, turn and unit registry", (): void => {
    const ruleRegistry = new RuleRegistry(),
      turn = new Turn(),
      unitRegistry = new UnitRegistry(),
      performed: any[] = [],
      unit = Object.create(Unit.prototype, {
        tile: { value: () => ({} as Tile) },
        action: { value: (action: unknown) => performed.push(action) },
      }) as Unit,
      [stowed] = lifecycleRules(
        'civ1-unit',
        { ruleRegistry, turn, unitRegistry },
        {
          ActiveUnit: ActiveUnit as never,
          InactiveUnit: InactiveUnit as never,
          removedOnActivate: [Fortified],
          stowable: [Land, Air],
          shortfallFactor: 0.5,
        }
      ).stowed;

    stowed.process(unit);

    expect(performed).to.have.length(1);
    expect(performed[0].ruleRegistry()).to.equal(ruleRegistry);
    expect(performed[0]._turn).to.equal(turn);
    expect(performed[0]._unitRegistry).to.equal(unitRegistry);
  });
});
