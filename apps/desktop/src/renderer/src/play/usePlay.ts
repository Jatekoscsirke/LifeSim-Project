/**
 * The play screen's data and actions: loads the save, narrates the year, performs
 * actions, and runs the scene reply flow (odds card, roll, rethink, walk away).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EventLogEntry, GameState } from '@hollow/shared';
import type {
  AppStatus,
  CostSummary,
  CustomDoneView,
  CustomPreviewView,
  RollResultView,
  SceneOddsView,
  SceneView,
  UntoldView,
  YearCardView,
  YearOptionView,
  YearStoryView,
} from '../../../shared/api';
import { api, errorText } from '../ui';
import type { DieState } from './RollWindow';

export function usePlay(saveId: string, status: AppStatus | null, onError: (m: string) => void) {
  const [state, setState] = useState<GameState | null>(null);
  const [log, setLog] = useState<EventLogEntry[]>([]);
  const [options, setOptions] = useState<YearOptionView[]>([]);
  const [story, setStory] = useState<YearStoryView | null>(null);
  const [cost, setCost] = useState<CostSummary | null>(null);
  const [busy, setBusy] = useState(false);
  /** Why this life could not be opened, or null. */
  const [loadError, setLoadError] = useState<string | null>(null);
  const [card, setCard] = useState<YearCardView | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [scene, setScene] = useState<SceneView | null>(null);
  /** The latest moment when its story never arrived (D101): offers Try again. */
  const [untold, setUntold] = useState<UntoldView | null>(null);
  const [reply, setReply] = useState('');
  /** The odds card for the reply about to be rolled, and the id that roll will use (D44). */
  const [odds, setOdds] = useState<{ id: string; view: SceneOddsView } | null>(null);
  const [hintOdds, setHintOdds] = useState<Record<string, SceneOddsView>>({});
  /** A typed action outside a scene, read but not done yet, and the id doing it will use (D75). */
  const [custom, setCustom] = useState<{ id: string; view: CustomPreviewView } | null>(null);
  /** The roll window's die (D88): null before the roll, then the engine's result once in. */
  const [die, setDie] = useState<DieState>(null);
  /** The year the screen last showed, to notice when a new one begins. */
  const yearRef = useRef<number | null>(null);
  /** The warning before an action that spends the year's last months, and what to do on yes. */
  const [yearWarn, setYearWarn] = useState<{ text: string; go: () => void } | null>(null);

  const refresh = useCallback(async () => {
    const [s, l, o, c, yc, sc, un] = await Promise.all([
      api.load(saveId),
      api.eventLog(saveId),
      api.options(saveId),
      api.cost(saveId),
      api.yearCard(saveId),
      api.scene(saveId),
      api.untold(saveId),
    ]);
    // A new year began (its last month spent, or the year let pass): its card opens on its own.
    const was = yearRef.current;
    yearRef.current = s.meta.currentYear;
    if (was !== null && s.meta.currentYear > was) {
      setStory(await api.yearStory(saveId));
      setCardOpen(Boolean(yc?.hasCard && !yc.pickedId && !sc?.open));
    }
    setCard(yc);
    setScene(sc);
    setUntold(un);
    setState(s);
    setLog(l);
    setOptions(o);
    setCost(c);
  }, [saveId]);

  const narrate = useCallback(async () => {
    setStory(await api.yearStory(saveId));
    // A scene left open when the game was closed gets its opening narrated now.
    await api.sceneOpen(saveId);
    await refresh();
  }, [saveId, refresh]);

  /** Opens the life. A damaged or newer save fails here: the screen says why. */
  const open = useCallback(async () => {
    setLoadError(null);
    try {
      await narrate();
    } catch (err) {
      setLoadError(errorText(err));
    }
  }, [narrate]);

  useEffect(() => {
    void open();
  }, [open]);

  /** Runs one step with the busy flag set, and reports any error. */
  const busyWhile = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const perform = (action: Record<string, unknown>) =>
    busyWhile(async () => {
      const r = await api.perform(saveId, { id: crypto.randomUUID(), ...action });
      if (r.outcome.result === 'rejected') onError(`Not possible: ${r.outcome.reason}`);
      await refresh();
      if (action.kind === 'year_pick' && r.outcome.result !== 'rejected') {
        setCardOpen(false);
        setReply('');
        await api.sceneOpen(saveId);
        await refresh();
      }
    });

  /**
   * Asks first when this many months would end the year ("this ends your year"),
   * and says so if this year's path is still unchosen. Otherwise goes straight on.
   */
  const guardYear = (months: number, go: () => void) => {
    const left = state?.meta.monthsLeft ?? 0;
    if (months <= 0 || months < left) return go();
    const unpicked = Boolean(card?.hasCard && !card.pickedId);
    const inScene = Boolean(state?.character.scene);
    // Longer than the months left: it runs on into next year (D84).
    const over = months - left;
    const uses =
      over > 0
        ? `This runs ${over === 1 ? '1 month' : `${over} months`} into next year`
        : 'This uses your last months';
    const text = inScene
      ? `${uses}. The year ends when your scene does.`
      : unpicked
        ? `${uses} and ends your year. You haven't chosen this year's path, so that choice will be lost.`
        : `${uses} and ends your year.`;
    setYearWarn({ text, go });
  };

  /** An Actions-tab action, with the year-end warning when it spends the last months. */
  const act = async (action: Record<string, unknown>) => {
    const o = options.find((x) => JSON.stringify(x.action) === JSON.stringify(action));
    guardYear(o?.months ?? 0, () => void perform(action));
  };

  /**
   * Rolls a reply: the engine rolls with the reading already made, and the story moves on.
   * From the roll window (D88) the die lands as soon as the engine has rolled (D99): the
   * first call only rolls and saves, and the story is written after it while the result
   * shows. The window stays until Continue. Without it ("roll at once", certain acts) one
   * call does both.
   */
  const roll = async (id: string, words: string, windowed = false) => {
    if (windowed) setDie({ result: null });
    let rolled: RollResultView | null = null;
    /** The die is in the window already; Continue may close it before the story arrives. */
    let shown = false;
    await busyWhile(async () => {
      if (windowed) {
        const first = await api.sceneReply(saveId, id, words, false);
        rolled = [...(first?.entries ?? [])].reverse().find((e) => e.kind === 'reply')?.die ?? null;
        shown = rolled !== null;
        if (rolled) setDie({ result: rolled });
      }
      const v = await api.sceneReply(saveId, id, words);
      setReply('');
      rolled ??= [...(v?.entries ?? [])].reverse().find((e) => e.kind === 'reply')?.die ?? null;
      if (v?.note) onError(`The narrator had trouble: ${v.note}`);
      await refresh();
    });
    // Setting it again after Continue would show this roll on the next reply's odds card.
    if (shown) return;
    const got = rolled as RollResultView | null;
    if (windowed && got) return setDie({ result: got });
    setDie(null);
    setOdds(null);
  };

  /** Closes the roll window once its result was seen (D88). */
  const closeRoll = () => {
    setDie(null);
    setOdds(null);
    setCustom(null);
  };

  /**
   * One reply in the year's scene. The AI reads it against the whole character and
   * the odds card shows every modifier before anything is rolled (D44). Impossible
   * replies and "roll at once" go straight on; the story refuses the impossible for free.
   */
  const say = async (text: string) => {
    const words = text.trim();
    if (!words || busy) return;
    const id = crypto.randomUUID();
    if (status?.rollAtOnce) return roll(id, words);
    let view: SceneOddsView | null = null;
    await busyWhile(async () => {
      view = await api.sceneOdds(saveId, id, words);
    });
    const v = view as SceneOddsView | null;
    if (!v) return;
    // Impossible replies are refused in the story, and certain acts just happen: no card.
    if (!v.possible || v.certain) return roll(id, words);
    setOdds({ id, view: v });
  };

  /**
   * Does a typed action outside a scene, as it was read (D75). An own deed rolled from
   * the roll window (D88) keeps the window open on its result until Continue.
   */
  const runCustom = (id: string, words: string, windowed = false) =>
    busyWhile(async () => {
      if (windowed) setDie({ result: null });
      let r: CustomDoneView;
      let first: CustomDoneView | null;
      try {
        // From the roll window the die lands once the engine has rolled (D99); the
        // story is written by the second call while the result shows.
        first = windowed ? await api.customAction(saveId, id, words, false) : null;
        if (first?.rolled) setDie({ result: first.rolled });
        r =
          first && (first.refused || first.opensScene)
            ? first
            : await api.customAction(saveId, id, words);
        if (first?.rolled) r = { ...r, rolled: r.rolled ?? first.rolled };
      } catch (err) {
        setDie(null);
        throw err;
      }
      // Already in the window: Continue may have closed it, so leave it alone.
      const shown = Boolean(first?.rolled);
      if (windowed && r.rolled && !shown) setDie({ result: r.rolled });
      else if (!shown) {
        setDie(null);
        setCustom(null);
      }
      if (r.refused) {
        setReply(words);
        return onError(r.refused);
      }
      setReply('');
      if (r.opensScene) {
        setCardOpen(false);
        await api.sceneOpen(saveId);
      }
      if (r.note) onError(`The narrator had trouble: ${r.note}`);
      await refresh();
    });

  /** A typed action, with the year-end warning when it spends the last months. */
  const doCustom = (id: string, words: string, months: number, windowed = false) =>
    guardYear(months, () => void runCustom(id, words, windowed));

  /**
   * Typed words outside a scene (D75): read into one action and shown on a card
   * (what it was read as, months, and an own deed's odds) before anything is spent.
   * "Roll at once" skips the card unless the words were refused or can't be done now.
   */
  const sayCustom = async (text: string) => {
    const words = text.trim();
    if (!words || busy) return;
    const id = crypto.randomUUID();
    let view: CustomPreviewView | null = null;
    await busyWhile(async () => {
      view = await api.customPreview(saveId, id, words);
    });
    const v = view as CustomPreviewView | null;
    if (!v) return;
    // Nothing to weigh (Dave: roll only for what needs it): a deed with no roll just happens.
    const noRoll = v.kind === 'deed' && Boolean(v.odds?.certain);
    if ((status?.rollAtOnce || noRoll) && v.kind !== 'refused' && !v.blocked)
      return doCustom(id, words, v.months);
    setCustom({ id, view: v });
  };

  /** Back to the box with the words, to change them. */
  const changeCustom = () => {
    if (custom) setReply(custom.view.text);
    setCustom(null);
  };

  const rethink = () => {
    if (odds) setReply(odds.view.text);
    setOdds(null);
  };

  // Free, offline odds for the suggested replies, shown on hover.
  const suggestionKey = scene?.open ? JSON.stringify(scene.suggestions) : '';
  useEffect(() => {
    if (!suggestionKey) return setHintOdds({});
    let live = true;
    void api.suggestionOdds(saveId, JSON.parse(suggestionKey) as string[]).then((list) => {
      if (live) setHintOdds(Object.fromEntries(list.map((o) => [o.text, o])));
    });
    return () => {
      live = false;
    };
  }, [saveId, suggestionKey]);

  /** Bumped after every debug change, so the debug panel re-reads its values. */
  const [debugVersion, setDebugVersion] = useState(0);

  /** A debug panel change (D63). Lands on the new year's card or the forced scene. */
  const debugRun = async (action: Record<string, unknown> & { kind: string }) => {
    let ok = false;
    await busyWhile(async () => {
      const r = await api.perform(saveId, { id: crypto.randomUUID(), ...action });
      if (r.outcome.result === 'rejected') return onError(`Not possible: ${r.outcome.reason}`);
      ok = true;
      if (action.kind === 'debug_force_option') {
        setCardOpen(false);
        setReply('');
        await api.sceneOpen(saveId);
      }
      await refresh();
      const set = action.set as { age?: number } | undefined;
      if (
        set?.age !== undefined &&
        r.state.character.yearCard &&
        !r.state.character.yearCard.pickedId
      )
        setCardOpen(true);
    });
    setDebugVersion((v) => v + 1);
    return ok;
  };

  const leaveScene = () =>
    busyWhile(async () => {
      await api.sceneLeave(saveId, crypto.randomUUID());
      await refresh();
    });

  /** Asks again for the story that never arrived (D101). Nothing is rolled twice. */
  const retell = () =>
    busyWhile(async () => {
      if (story?.source === 'plain') {
        const again = await api.yearStory(saveId);
        setStory(again);
        if (again.source === 'plain') onError(`The narrator had trouble: ${again.note}`);
      } else {
        const why = await api.retell(saveId);
        if (why) onError(`The narrator had trouble: ${why}`);
      }
      await refresh();
    });

  const groups = useMemo(() => {
    const g = (name: YearOptionView['group']) => options.filter((o) => o.group === name);
    return { rest: g('rest'), work: g('work'), train: g('train'), travel: g('travel') };
  }, [options]);

  return {
    loadError,
    reopen: open,
    state,
    log,
    story,
    cost,
    busy,
    card,
    cardOpen,
    setCardOpen,
    scene,
    reply,
    setReply,
    odds,
    hintOdds,
    groups,
    act,
    perform,
    yearWarn,
    setYearWarn,
    roll,
    die,
    closeRoll,
    say,
    rethink,
    custom,
    sayCustom,
    doCustom,
    changeCustom,
    leaveScene,
    untold,
    retell,
    debugRun,
    debugVersion,
  };
}

export type PlayData = ReturnType<typeof usePlay>;
