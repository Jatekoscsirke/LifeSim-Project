/**
 * Own deeds (D75): something the player typed that no button does. One roll by
 * the scene rules (same target, modifiers and odds as a scene beat), months and
 * caps from its size in rules.yaml. Pure apart from the roll.
 */
import type {
  DeedIntent,
  DeedSize,
  GameState,
  Ruleset,
  SceneBeatPlan,
  SceneIntent,
  SceneState,
  YearContent,
} from '@hollow/shared';

/** The option id a deed's one-beat scene carries. It is on no card, so no path adds to it. */
export const DEED_OPTION_ID = 'own_deed';

/** A one-beat scene for a deed, so the roll, target and modifiers are exactly a scene beat's. */
export function deedScene(state: GameState, rules: Ruleset): SceneState {
  return {
    optionId: DEED_OPTION_ID,
    templateId: DEED_OPTION_ID,
    year: state.meta.currentYear,
    plan: [
      {
        label: 'Own deed',
        attributes: rules.stats.map((s) => s.key),
        fight: false,
        difficulty: rules.deeds.difficulty,
        foe: null,
      },
    ],
    results: [],
    setting: null,
    size: 'normal',
    twist: false,
    events: [],
    hint: null,
  };
}

/** The deed's beat as seed growth sees it: a risky deed is real risk (D73). */
export function deedGrowthBeat(beat: SceneBeatPlan, intent: DeedIntent): SceneBeatPlan {
  return intent.risky ? { ...beat, fight: true } : beat;
}

/** A deed's reading as a scene intent. Deeds always roll and reach for no story aims. */
export function deedSceneIntent(intent: DeedIntent): SceneIntent {
  return { ...intent, possible: true, certain: false, aims: [], pursuesHint: false };
}

export interface DeedGains {
  stats: number;
  gold: number;
  healthLoss: number;
}

/**
 * What a deed gives or takes for its outcome step (0 disaster .. 4 triumph):
 * a success or better gives the full cap, a mixed result half; gold only when it
 * was done for money, health only when it was risky. Children lose less (scene rules).
 */
export function deedGains(
  state: GameState,
  content: YearContent,
  rules: Ruleset,
  size: DeedSize,
  intent: DeedIntent,
  step: number,
): DeedGains {
  const cap = rules.deeds.sizes[size];
  const share = step >= 3 ? 1 : step === 2 ? 0.5 : 0;
  const t = content.scenes.tuning;
  const c = state.character;
  const child = c.age < t.childAgeBelow ? t.childPenaltyShare : 1;
  const hurt = step === 0 ? 1 : step === 1 ? 0.5 : 0;
  return {
    stats: Math.floor(cap.stats * share),
    gold: intent.earns ? Math.floor(cap.gold * share) : 0,
    healthLoss: intent.risky ? Math.floor(((c.maxHealth * cap.healthPct) / 100) * hurt * child) : 0,
  };
}
