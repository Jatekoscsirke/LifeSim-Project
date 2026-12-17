/**
 * The chronicle: the story feed, the Actions and Travel panels, the scene bar with
 * suggested replies and the odds card, and the free-text reply box.
 */
import type { CreationInfo, YearOptionView } from '../../../shared/api';
import { Icon } from '../icons';
import { Ribbon } from '../ui';
import type { Tab } from './BottomBar';
import { ChoiceCard } from './ChoiceCard';
import { CustomCard } from './CustomCard';
import { Feed } from './Feed';
import { OddsCard, oddsLine } from './odds';
import type { PlayData } from './usePlay';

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
  const { tab, setTab, realmName } = props;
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
  const c = state.character;
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const pick = (list: YearOptionView[], key: string) =>
    list.find((o) => o.key === key) ?? list.find((o) => !o.blocked) ?? list[0];
  const train = pick(groups.train, trainKey);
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
                {[...groups.rest, ...groups.work].map((o) => (
                  <ChoiceCard
                    key={o.key}
                    o={o}
                    icon={o.group === 'rest' ? 'rest' : 'hammer'}
                    testid={`option-${o.key}`}
                    busy={busy}
                    onPick={act}
                  />
                ))}
                {train && (
                  <ChoiceCard
                    o={train}
                    icon={train.key.split(':')[1] ?? 'strength'}
                    testid="option-train"
                    busy={busy}
                    onPick={act}
                    label={
                      <select
                        aria-label="Attribute to train"
                        value={train.key}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setTrainKey(e.target.value)}
                      >
                        {groups.train.map((o) => (
                          <option key={o.key} value={o.key}>
                            {o.label}
                          </option>
                        ))}
                      </select>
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
