/**
 * The play screen, laid out like Dave's mockup: logo and menu on the left, the
 * top bar, the chronicle with choice cards in the centre, the character panel on
 * the right, and the bottom bar with the small "Let the year pass" button. The year also
 * ends on its own when its last month is spent (Dave, 2026-12-17). The pieces live in play/.
 */
import { useEffect, useState } from 'react';
import type { AppStatus, CreationInfo } from '../../shared/api';
import { Icon } from './icons';
import { AgeWarning } from './play/AgeWarning';
import { Belongings } from './play/Belongings';
import { BottomBar, type Tab } from './play/BottomBar';
import { CharacterPanel } from './play/CharacterPanel';
import { CharacterView } from './play/CharacterView';
import { Chronicle } from './play/Chronicle';
import { DeathScreen } from './play/DeathScreen';
import { DebugPanel } from './play/DebugPanel';
import { LastMoment } from './play/LastMoment';
import { LifeLog } from './play/LifeLog';
import { SideNav, type View } from './play/SideNav';
import { TopBar } from './play/TopBar';
import { usePlay } from './play/usePlay';
import { Logo } from './ui';
import { YearCard } from './YearCard';

export function Play(props: {
  saveId: string;
  info: CreationInfo;
  status: AppStatus | null;
  onError: (m: string) => void;
  onSettings: () => void;
  onMenu: () => void;
}) {
  const { saveId, info } = props;
  const g = usePlay(saveId, props.status, props.onError);
  const [view, setView] = useState<View>('chronicle');
  const [tab, setTab] = useState<Tab | null>(null);
  const [ageWarn, setAgeWarn] = useState<string | null>(null);
  /** The attribute and destination picked in the Actions and Travel panels; kept across views. */
  const [trainKey, setTrainKey] = useState('');
  const [travelKey, setTravelKey] = useState('');
  const { state, card, busy, perform } = g;
  /** The debug panel (F9) and its reveal mode: playtest builds only (D63). */
  const debugOn = Boolean(props.status?.debug);
  const [debugOpen, setDebugOpen] = useState(false);
  const [reveal, setReveal] = useState(false);
  /** The death screen shows over a finished life until the player reads the log (D70). */
  const [deathHidden, setDeathHidden] = useState(false);
  useEffect(() => {
    if (!debugOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        setDebugOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [debugOn]);

  if (!state) return <main className="loading quiet">Loading…</main>;
  const c = state.character;
  const realmName = (id: string | null | undefined) =>
    info.realms.find((r) => r.id === id)?.name ?? '';

  /**
   * Let the year pass: the unused months become one quiet rest. Warns first when this
   * year's choice or scene is unfinished (fix 5).
   */
  const passYear = () => {
    if (c.scene)
      setAgeWarn(
        "Your scene this year isn't finished. If you let the year pass now, it ends as if you walked away.",
      );
    else if (card?.hasCard && !card.pickedId)
      setAgeWarn(
        "You haven't chosen this year's path. If you let the year pass now, the choice is lost.",
      );
    else void perform({ kind: 'age_up' });
  };
  const left = state.meta.monthsLeft;

  return (
    <div className="game">
      <div className="g-logo">
        <Logo />
      </div>

      <TopBar
        state={state}
        realmName={realmName}
        monthsPerYear={info.monthsPerYear}
        onSettings={props.onSettings}
      />
      <SideNav saveId={saveId} view={view} setView={setView} onMenu={props.onMenu} />

      <main className="g-main frame">
        {view === 'chronicle' && (
          <Chronicle
            g={{ ...g, state }}
            info={info}
            tab={tab}
            setTab={setTab}
            realmName={realmName}
            keys={{ trainKey, setTrainKey, travelKey, setTravelKey }}
          />
        )}
        {view === 'character' && <CharacterView state={state} info={info} realmName={realmName} />}
        {view === 'inventory' && card && <Belongings profile={card.profile} />}
        {view === 'log' && <LifeLog log={g.log} />}
      </main>

      <CharacterPanel state={state} info={info} card={card} cost={g.cost} status={props.status} />
      <BottomBar view={view} setView={setView} tab={tab} setTab={setTab} />

      <button
        className="g-ageup"
        disabled={busy || (!c.alive && !deathHidden)}
        data-testid="age-up"
        title={
          c.alive && left > 0
            ? `The ${left} unused month${left === 1 ? '' : 's'} pass as a quiet rest.`
            : undefined
        }
        onClick={c.alive ? passYear : () => setDeathHidden(false)}
      >
        <Icon name="hourglass" size={22} />
        <span>{c.alive ? 'LET THE YEAR PASS' : deathHidden ? 'EPITAPH' : 'LIFE ENDED'}</span>
      </button>

      {ageWarn && (
        <AgeWarning
          text={ageWarn}
          confirm="Let it pass"
          onBack={() => {
            setAgeWarn(null);
            if (card?.hasCard && !card.pickedId && !c.scene) g.setCardOpen(true);
          }}
          onConfirm={() => {
            setAgeWarn(null);
            void perform({ kind: 'age_up' });
          }}
        />
      )}
      {g.yearWarn && (
        <AgeWarning
          text={g.yearWarn.text}
          confirm="End the year"
          onBack={() => g.setYearWarn(null)}
          onConfirm={() => {
            const go = g.yearWarn!.go;
            g.setYearWarn(null);
            go();
          }}
        />
      )}

      {card?.profile.deathbed && (
        <LastMoment
          deathbed={card.profile.deathbed}
          busy={busy}
          onChoose={(facing, words) =>
            void perform({ kind: 'last_moment', facing, ...(words.trim() ? { words } : {}) })
          }
        />
      )}
      {!c.alive && !deathHidden && (
        <DeathScreen
          saveId={saveId}
          onError={props.onError}
          onMenu={props.onMenu}
          onLog={() => {
            setDeathHidden(true);
            setView('log');
          }}
        />
      )}
      {g.cardOpen && card?.hasCard && !card.pickedId && (
        <YearCard
          card={card}
          busy={busy}
          reveal={debugOn && reveal}
          onPick={(optionId) => void perform({ kind: 'year_pick', optionId })}
          onLater={() => g.setCardOpen(false)}
        />
      )}
      {debugOn && debugOpen && (
        <DebugPanel
          saveId={saveId}
          busy={busy}
          reveal={reveal}
          setReveal={setReveal}
          run={g.debugRun}
          version={g.debugVersion}
          onClose={() => setDebugOpen(false)}
        />
      )}
    </div>
  );
}
