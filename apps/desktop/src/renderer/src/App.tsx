/**
 * The game window, in the crimson and gold of Dave's mockup (D28). The play screen is the
 * game-style layout of D81 and D82: full-screen place art, the dialogue box at the bottom,
 * the icon rail on the right.
 * Screens: the main menu (D79: video, Continue lists the saves), new life, and play. Settings open as an overlay.
 * The menu theme plays on the menus (D76) and "Harbor and Meadow" while a life is played (D92).
 */
import { useCallback, useEffect, useState } from 'react';
import type { SaveMeta } from '@hollow/shared';
import type { AppStatus, CreationInfo } from '../../shared/api';
import castle from './assets/castle.png';
import { Icon } from './icons';
import { Play } from './Play';
import { NewLife } from './screens/NewLife';
import { Settings } from './screens/Settings';
import { TitleScreen } from './screens/TitleScreen';
import { aiLabel, api, Logo } from './ui';
import { useMusic } from './useMusic';

type Screen = 'title' | 'create' | 'play';
export function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [status, setStatusRaw] = useState<AppStatus | null>(null);
  /** Start-up problems (a damaged settings file, a key that can't be read), until dismissed. */
  const [notices, setNotices] = useState<string[]>([]);
  const setStatus = useCallback((s: AppStatus) => {
    setStatusRaw(s);
    if (s.notices.length) setNotices((n) => [...new Set([...n, ...s.notices])]);
  }, []);
  const [info, setInfo] = useState<CreationInfo | null>(null);
  const [saves, setSaves] = useState<SaveMeta[]>([]);
  const [saveId, setSaveId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  // The menu theme plays on the menus (D76) and "Harbor and Meadow" while a life is played (D92).
  useMusic(
    screen === 'play' ? 'game' : 'menu',
    status !== null,
    status?.music.volume ?? 0,
    status?.music.muted ?? true,
  );

  const refreshSaves = useCallback(async () => setSaves(await api.listSaves()), []);

  useEffect(() => {
    void api.status().then(setStatus);
    void api.creationInfo().then(setInfo);
    void refreshSaves();
  }, [refreshSaves, setStatus]);

  const openSave = (id: string) => {
    setSaveId(id);
    setScreen('play');
  };
  const toTitle = () => {
    setScreen('title');
    void refreshSaves();
  };

  return (
    <div className="app">
      {/* The play screen is full-screen art (D81); the notice stays on the menus. */}
      {status && !status.lore.canon && screen !== 'play' && (
        <div className="notice">
          <strong>Placeholder content.</strong> Settlement tables, age limits, capitals and NPCs are
          stand-ins until you write them.
        </div>
      )}
      {notices.map((n) => (
        <div
          key={n}
          className="notice bad"
          onClick={() => setNotices((l) => l.filter((x) => x !== n))}
        >
          {n} <small>(click to dismiss)</small>
        </div>
      ))}
      {error && (
        <div className="notice bad" onClick={() => setError('')}>
          {error} <small>(click to dismiss)</small>
        </div>
      )}

      {screen === 'play' && saveId && info ? (
        <Play
          key={saveId}
          saveId={saveId}
          info={info}
          status={status}
          onError={setError}
          onSettings={() => setShowSettings(true)}
          onMenu={toTitle}
        />
      ) : screen === 'title' ? (
        <TitleScreen
          saves={saves}
          aiLabel={aiLabel(status?.ai.mode ?? 'mock')}
          onNew={() => setScreen('create')}
          onOpen={openSave}
          onDelete={async (id) => {
            await api.deleteSave(id);
            await refreshSaves();
          }}
          onSettings={() => setShowSettings(true)}
          onQuit={() => void api.quit()}
        />
      ) : (
        <div className="frontpage">
          <aside className="front-art frame">
            <Logo />
            <img src={castle} alt="" className="castle" />
          </aside>
          <main className="front-main">
            <div className="row spread">
              <span className="pill">AI: {aiLabel(status?.ai.mode ?? 'mock')}</span>
              <button className="ghost" onClick={() => setShowSettings(true)}>
                <Icon name="gear" /> Settings
              </button>
            </div>
            {screen === 'create' && info && (
              <NewLife
                info={info}
                onCancel={() => setScreen('title')}
                onError={setError}
                debug={status?.debug ?? false}
                onCreated={async (id) => {
                  await refreshSaves();
                  openSave(id);
                }}
              />
            )}
          </main>
        </div>
      )}

      {showSettings && status && (
        <div className="overlay" onClick={() => setShowSettings(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <Settings
              status={status}
              onStatus={setStatus}
              onError={setError}
              onClose={() => setShowSettings(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
