/**
 * The chronicle: the story feed, the Actions and Travel panels, the scene bar with
 * suggested replies and the odds card, and the free-text reply box.
 */
import { useState } from 'react';
import type { CreationInfo, YearOptionView } from '../../../shared/api';
import { Icon } from '../icons';
import { Ribbon } from '../ui';
import type { Tab } from './BottomBar';
import { ChoiceCard } from './ChoiceCard';
import { CustomCard } from './CustomCard';
import { Feed } from './Feed';
import { OddsCard, oddsLine } from './odds';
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
  tab: Tab | null;
  setTab: (t: Tab | null) => void;
  realmName: (id: string | null | undefined) => string;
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
  } = props.g;
  const { trainKey, setTrainKey, travelKey, setTravelKey } = props.keys;
  const [tradeKey, setTradeKey] = useState('');
  const [studyKey, setStudyKey] = useState('');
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
      <div className="ribbon-row">
        <Ribbon>
          Year {state.meta.currentYear} — {here?.name ?? 'Unknown'}
        </Ribbon>
        {card?.hasCard && !card.pickedId && !cardOpen && (
          <button
            className="year-choice"
            data-testid="open-year-card"
            onClick={() => setCardOpen(true)}
          >
            <Icon name="star" size={16} /> Choose this year&apos;s path
          </button>
        )}
      </div>
      <Feed log={log} story={story} />

      {tab && (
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
      {scene?.open && (
        <div className="scene-bar" data-testid="scene-bar">
          <span>
            <b>{scene.optionName}</b> · {scene.beatLabel}
            {scene.foe && <> · against {scene.foe}</>}
            <small>
              {' '}
              ({scene.beat} of {scene.beats})
            </small>
          </span>
          {odds && (
            <OddsCard
              view={odds.view}
              busy={busy}
              onRoll={() => void roll(odds.id, odds.view.text)}
              onRethink={rethink}
            />
          )}
          <div className="suggestions" hidden={Boolean(odds)}>
            {scene.suggestions.map((t) => (
              <button
                key={t}
                className="suggestion"
                data-testid="scene-suggestion"
                disabled={busy}
                title={hintOdds[t] ? oddsLine(hintOdds[t]) : undefined}
                onClick={() => void say(t)}
              >
                {t}
              </button>
            ))}
            <button
              className="link"
              data-testid="scene-leave"
              disabled={busy}
              onClick={() => void leaveScene()}
            >
              Walk away
            </button>
          </div>
        </div>
      )}
      {custom && !scene?.open && (
        <CustomCard
          view={custom.view}
          busy={busy}
          onDo={() => void doCustom(custom.id, custom.view.text, custom.view.months)}
          onChange={changeCustom}
        />
      )}
      <form
        className={`write ${scene?.open ? 'live' : ''}`}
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
                  : 'Do something of your own this year, in your own words…'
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
    </>
  );
}
