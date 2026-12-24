/**
 * The play screen's centre (game-style play screen, step 1): the dialogue box with only
 * the current moment, the big choice buttons (the scene's replies or this year's paths),
 * the odds card, the Actions and Travel panels, and the write line inside the box. The
 * whole story so far opens as the Chronicle.
 */
import { useEffect, useState } from 'react';
import type { CreationInfo, YearOptionView } from '../../../shared/api';
import { Icon } from '../icons';
import { pickPortrait } from './art';
import { VILLAGER_ART } from './artFiles';
import { GainChips, type Tab } from './Hud';
import { ChoiceCard } from './ChoiceCard';
import { CustomCard } from './CustomCard';
import { Feed } from './Feed';
import { RollWindow } from './RollWindow';
import { DialogueBox, SceneChoices, useMoment, YearChoices } from './Stage';
import type { PlayData } from './usePlay';

/** The ways to train one attribute, in the order they are shown. */
const TRAIN_WAYS = [
  { way: 'practise', label: 'Practise' },
  { way: 'drill', label: 'Drill hard' },
  { way: 'teacher', label: 'Pay a teacher' },
];

export function Chronicle(props: {
  g: PlayData & { state: NonNullable<PlayData['state']> };
  info: CreationInfo;
  saveId: string;
  tab: Tab | null;
  setTab: (t: Tab | null) => void;
  realmName: (id: string | null | undefined) => string;
  /** Debug reveal mode (D63): option ids and card scores on the year's choices. */
  reveal: boolean;
  /** The chosen attribute to train and travel destination, kept by the play screen. */
  keys: {
    trainKey: string;
    setTrainKey: (k: string) => void;
    travelKey: string;
    setTravelKey: (k: string) => void;
  };
}) {
  const { tab, setTab, realmName, info } = props;
  const {
    state,
    log,
    story,
    card,
    cardOpen,
    setCardOpen,
    groups,
    busy,
    act,
    scene,
    odds,
    roll,
    die,
    closeRoll,
    rethink,
    hintOdds,
    say,
    leaveScene,
    reply,
    setReply,
    custom,
    sayCustom,
    doCustom,
    changeCustom,
    perform,
  } = props.g;
  const { trainKey, setTrainKey, travelKey, setTravelKey } = props.keys;
  const [tradeKey, setTradeKey] = useState('');
  const [studyKey, setStudyKey] = useState('');
  const [chronicleOpen, setChronicleOpen] = useState(false);
  useEffect(() => {
    if (!chronicleOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChronicleOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chronicleOpen]);
  const m = useMoment(log);
  // A scene's speaker: one of Dave's villager portraits, the same one all through the scene.
  const speaker = scene?.open
    ? pickPortrait(VILLAGER_ART, `${props.saveId}:${scene.year}:${scene.optionId}`)
    : null;
  const yearChoices = Boolean(cardOpen && card?.hasCard && !card.pickedId && !scene?.open);
  /** While the scene or this year's path waits for a choice, the Actions and Travel panels step aside. */
  const choosing = m.done && (Boolean(scene?.open) || yearChoices);
  const c = state.character;
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const pick = (list: YearOptionView[], key: string) =>
    list.find((o) => o.key === key) ?? list.find((o) => !o.blocked) ?? list[0];
  // Practise, drill hard and a teacher share one chosen attribute.
  const trainStat = info.stats.some((st) => st.key === trainKey)
    ? trainKey
    : (info.stats[0]?.key ?? '');
  const trainOption = (way: string) =>
    groups.train.find((o) => o.key === `train_stat:${way}:${trainStat}`);
  const trades = groups.work.filter((o) => o.way === 'trade');
  const trade = pick(trades, tradeKey);
  const studies = groups.train.filter((o) => o.way === 'path');
  const study = pick(studies, studyKey);
  const travel = pick(groups.travel, travelKey);
  // The box works all year (D75): in a scene it answers the scene, otherwise it is an action.
  const canWrite = c.alive && !state.meta.endedAt && (Boolean(scene?.open) || !c.deathbed);
  return (
    <>
      <GainChips facts={m.done ? m.facts : []} />
      <div className="stage">
        <div className="chronicle-panel" hidden={!chronicleOpen} data-testid="chronicle">
          <div className="chronicle-head">
            <span>Chronicle</span>
            <button aria-label="Close" onClick={() => setChronicleOpen(false)}>
              ×
            </button>
          </div>
          <Feed log={log} story={story} />
        </div>

        {tab && !choosing && (
          <div className="tab-panel" data-testid={`panel-${tab}`}>
            <div className="tab-panel-head">
              <span>{tab === 'actions' ? 'Actions' : 'Travel'}</span>
              <button aria-label="Close" onClick={() => setTab(null)}>
                ×
              </button>
            </div>
            <div className="choices">
              {tab === 'actions' && (
                <>
                  <div className="divider">Rest</div>
                  {groups.rest.map((o) => (
                    <ChoiceCard
                      key={o.key}
                      o={o}
                      icon="rest"
                      testid={`option-${o.key}`}
                      busy={busy}
                      onPick={act}
                    />
                  ))}
                  <div className="divider">Work</div>
                  {groups.work
                    .filter((o) => o.way !== 'trade')
                    .map((o) => (
                      <ChoiceCard
                        key={o.key}
                        o={o}
                        icon="hammer"
                        testid={`option-${o.key}`}
                        busy={busy}
                        onPick={act}
                      />
                    ))}
                  {trade && (
                    <ChoiceCard
                      o={trade}
                      icon="coins"
                      testid="option-trade"
                      busy={busy}
                      onPick={act}
                      label={
                        trades.length > 1 ? (
                          <select
                            aria-label="Trade to work"
                            value={trade.key}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setTradeKey(e.target.value)}
                          >
                            {trades.map((o) => (
                              <option key={o.key} value={o.key}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        ) : undefined
                      }
                    />
                  )}
                  <div className="divider">Train</div>
                  {TRAIN_WAYS.map(({ way, label }) => {
                    const o = trainOption(way);
                    if (!o) return null;
                    return (
                      <ChoiceCard
                        key={way}
                        o={o}
                        icon={trainStat}
                        testid={`option-train-${way}`}
                        busy={busy}
                        onPick={act}
                        label={
                          <span className="choice-pick">
                            {label}
                            <select
                              aria-label={`Attribute to ${label.toLowerCase()}`}
                              value={trainStat}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setTrainKey(e.target.value)}
                            >
                              {info.stats.map((st) => (
                                <option key={st.key} value={st.key}>
                                  {st.name}
                                </option>
                              ))}
                            </select>
                          </span>
                        }
                      />
                    );
                  })}
                  {study && (
                    <ChoiceCard
                      o={study}
                      icon="book"
                      testid="option-study"
                      busy={busy}
                      onPick={act}
                      label={
                        studies.length > 1 ? (
                          <select
                            aria-label="Path to study"
                            value={study.key}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setStudyKey(e.target.value)}
                          >
                            {studies.map((o) => (
                              <option key={o.key} value={o.key}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        ) : undefined
                      }
                    />
                  )}
                </>
              )}
              {tab === 'travel' && travel && (
                <ChoiceCard
                  o={travel}
                  icon="map"
                  testid="option-travel"
                  busy={busy}
                  onPick={act}
                  wide
                  label={
                    <select
                      aria-label="Destination"
                      value={travel.key}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setTravelKey(e.target.value)}
                    >
                      {groups.travel.map((o) => {
                        const p = state.places[(o.action.placeId as string) ?? ''];
                        return (
                          <option key={o.key} value={o.key}>
                            {p ? `${p.name} (${p.kind}, ${realmName(p.regionId)})` : o.label}
                          </option>
                        );
                      })}
                    </select>
                  }
                />
              )}
            </div>
          </div>
        )}
        <div className="stage-choices">
          {card?.hasCard && !card.pickedId && !cardOpen && !scene?.open && (
            <button
              className="big-choice year-choice"
              data-testid="open-year-card"
              onClick={() => setCardOpen(true)}
            >
              <Icon name="star" size={22} />
              <span className="big-choice-label">Choose this year&apos;s path</span>
              <span />
            </button>
          )}
          {scene?.open && m.done && (
            <div className="scene-bar" data-testid="scene-bar">
              {!odds && (
                <SceneChoices
                  suggestions={scene.suggestions}
                  hintOdds={hintOdds}
                  info={info}
                  busy={busy}
                  onSay={(t) => void say(t)}
                  onLeave={() => void leaveScene()}
                />
              )}
            </div>
          )}
          {odds && (
            <RollWindow
              view={odds.view}
              die={die}
              onRoll={() => void roll(odds.id, odds.view.text, true)}
              onRethink={rethink}
              onClose={closeRoll}
            />
          )}
          {yearChoices && m.done && card && (
            <YearChoices
              card={card}
              busy={busy}
              reveal={props.reveal}
              onPick={(optionId) => void perform({ kind: 'year_pick', optionId })}
              onLater={() => setCardOpen(false)}
            />
          )}
          {custom && !scene?.open && (
            <CustomCard
              view={custom.view}
              busy={busy}
              die={die}
              onDo={() => void doCustom(custom.id, custom.view.text, custom.view.months, true)}
              onChange={changeCustom}
              onClose={closeRoll}
            />
          )}
        </div>
        <DialogueBox
          name={
            scene?.open
              ? `${scene.optionName}${scene.twist ? ' · A twist' : ''} · ${scene.beat} of ${scene.beats}`
              : (here?.name ?? 'Unknown')
          }
          m={m}
          story={story}
          untold={props.g.untold}
          busy={busy}
          onRetell={() => void props.g.retell()}
          portrait={speaker}
          onChronicle={() => setChronicleOpen((o) => !o)}
        >
          <form
            className={`write dialogue-write ${scene?.open ? 'live' : ''}`}
            onSubmit={(e) => {
              e.preventDefault();
              // In a scene the words answer it; otherwise they are an action of their own (D75).
              void (scene?.open ? say(reply) : sayCustom(reply));
            }}
          >
            <Icon name="pen" />
            <input
              disabled={!canWrite || busy || Boolean(odds) || Boolean(custom)}
              aria-label="Write your own action"
              data-testid="scene-input"
              maxLength={600}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={
                !c.alive
                  ? 'This life has ended.'
                  : scene?.open
                    ? 'What do you do? Say it in your own words…'
                    : c.deathbed
                      ? 'Your last moment has come.'
                      : 'Or do something of your own…'
              }
            />
            <button
              type="submit"
              className="icon-button"
              aria-label="Send"
              data-testid="scene-send"
              disabled={!canWrite || busy || Boolean(odds) || Boolean(custom) || !reply.trim()}
            >
              <Icon name="send" />
            </button>
          </form>
        </DialogueBox>
      </div>
    </>
  );
}
