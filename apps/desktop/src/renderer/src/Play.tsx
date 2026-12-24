/**
 * The play screen, laid out like Dave's game-style concept (D81): the place's art fills
 * the screen; the player's portrait, health and coin top left; the place name, season
 * and month diamonds top right; the dialogue box and big choices at the bottom; the icon
 * rail on the right opens the character, inventory, actions, travel and the life log
 * over the scene; the hourglass lets the year pass. The year also ends on its own when
 * its last month is spent (D77). The pieces live in play/.
 */
import { useEffect, useState } from 'react';
import type { AppStatus, CreationInfo } from '../../shared/api';
import { AgeWarning } from './play/AgeWarning';
import { pickPlaceArt } from './play/art';
import { PLACE_ART } from './play/artFiles';
import { Belongings } from './play/Belongings';
import { CharacterPanel } from './play/CharacterPanel';
import { CharacterView } from './play/CharacterView';
import { Chronicle } from './play/Chronicle';
import { DeathScreen } from './play/DeathScreen';
import { DebugPanel } from './play/DebugPanel';
import { Hourglass, HudWindow, IconRail, PlaceBanner, PlayerBadge, type Tab } from './play/Hud';
import { Journal } from './play/Journal';
import { LastMoment } from './play/LastMoment';
import { LifeLog } from './play/LifeLog';
import { SaveCheck } from './play/SaveCheck';
import { carryShown } from './play/hudText';
import { usePlay } from './play/usePlay';

/** The windows the icon rail opens over the scene. */
type View = 'play' | 'character' | 'inventory' | 'log' | 'journal';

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
  const [view, setView] = useState<View>('play');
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

  if (!state && g.loadError !== null)
    return (
      <main className="yc-backdrop">
        <div className="yc frame load-failed" data-testid="load-failed">
          <h2>This life could not be opened</h2>
          <p>Its save may be damaged, or made by a newer version of the game.</p>
          <p className="quiet small">{g.loadError}</p>
          <div className="row death-buttons">
            <button className="primary" data-testid="load-again" onClick={() => void g.reopen()}>
              Try again
            </button>
            <button className="ghost" data-testid="load-menu" onClick={props.onMenu}>
              Main menu
            </button>
          </div>
        </div>
      </main>
    );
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

  const here = c.locationId ? state.places[c.locationId] : undefined;
  const background = info.backgrounds.find((b) => b.id === c.backgroundId)?.name ?? '';
  const art = pickPlaceArt(PLACE_ART, here);
  const toggleView = (v: View) => {
    setTab(null);
    setView(view === v ? 'play' : v);
  };
  const toggleTab = (t: Tab) => {
    setView('play');
    setTab(tab === t ? null : t);
  };

  return (
    <div className="game hud">
      <div
        className="hud-scene"
        data-testid="place-art"
        style={art ? { backgroundImage: `url(${art})` } : undefined}
      />
      <div className="hud-shade" />

      <PlayerBadge state={state} background={background} />
      <PlaceBanner
        place={here?.name ?? 'Unknown'}
        realm={realmName(here?.regionId)}
        monthsLeft={left}
        monthsPerYear={info.monthsPerYear}
        carry={carryShown(state)}
      />
      <IconRail
        items={[
          {
            id: 'character',
            icon: 'person',
            label: 'Character',
            active: view === 'character',
            onClick: () => toggleView('character'),
          },
          {
            id: 'inventory',
            icon: 'bag',
            label: 'Inventory',
            active: view === 'inventory',
            onClick: () => toggleView('inventory'),
          },
          {
            id: 'actions',
            icon: 'swords',
            label: 'Actions',
            active: tab === 'actions',
            onClick: () => toggleTab('actions'),
          },
          { id: 'relationships', icon: 'people', label: 'Relationships', later: 'Milestone 2.5' },
          {
            id: 'journal',
            icon: 'book',
            label: 'Journal',
            active: view === 'journal',
            onClick: () => toggleView('journal'),
          },
          {
            id: 'travel',
            icon: 'map',
            label: 'Travel',
            active: tab === 'travel',
            onClick: () => toggleTab('travel'),
          },
          {
            id: 'log',
            icon: 'scroll',
            label: 'Life Log',
            active: view === 'log',
            onClick: () => toggleView('log'),
          },
          { id: 'settings', icon: 'gear', label: 'Settings', onClick: props.onSettings },
          { id: 'menu', icon: 'banner', label: 'Main menu', onClick: props.onMenu },
        ]}
      />

      <main className="hud-stage">
        <Chronicle
          g={{ ...g, state }}
          info={info}
          saveId={saveId}
          tab={tab}
          setTab={setTab}
          realmName={realmName}
          reveal={debugOn && reveal}
          keys={{ trainKey, setTrainKey, travelKey, setTravelKey }}
        />
      </main>

      {view === 'character' && (
        <HudWindow title={c.name} wide testid="window-character" onClose={() => setView('play')}>
          <div className="hud-character">
            <CharacterPanel
              state={state}
              info={info}
              card={card}
              cost={g.cost}
              status={props.status}
            />
            <CharacterView state={state} info={info} realmName={realmName} />
          </div>
        </HudWindow>
      )}
      {view === 'inventory' && card && (
        <HudWindow title="Inventory" testid="window-inventory" onClose={() => setView('play')}>
          <Belongings profile={card.profile} />
        </HudWindow>
      )}
      {view === 'journal' && (
        <Journal saveId={saveId} version={state} onClose={() => setView('play')} />
      )}
      {view === 'log' && (
        <HudWindow title="Life Log" testid="window-log" onClose={() => setView('play')}>
          <LifeLog log={g.log} />
          <SaveCheck saveId={saveId} />
        </HudWindow>
      )}

      <Hourglass
        label={c.alive ? 'LET THE YEAR PASS' : deathHidden ? 'EPITAPH' : 'LIFE ENDED'}
        disabled={busy || (!c.alive && !deathHidden)}
        title={
          c.alive && left > 0
            ? `The ${left} unused month${left === 1 ? '' : 's'} pass as a quiet rest.`
            : undefined
        }
        onClick={c.alive ? passYear : () => setDeathHidden(false)}
      />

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
          onMenu={props.onMenu}
          onLog={() => {
            setDeathHidden(true);
            setView('log');
          }}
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
