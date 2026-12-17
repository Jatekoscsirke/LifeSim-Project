/** Settings overlay: AI service, API keys, model per AI function (D30, D41), menu music (D76) and roll at once (D44). */
import { useState } from 'react';
import { KEY_PROVIDERS, type AiMode, type AppStatus, type KeyProvider } from '../../../shared/api';
import { aiLabel, api, Ribbon } from '../ui';

const SERVICE_NAMES: Record<string, string> = {
  anthropic: 'Claude',
  openai: 'ChatGPT',
  deepseek: 'DeepSeek',
};

/** One model per AI function, from the listed models of services with a key (D30). */
function AiModels(props: { status: AppStatus; run: (fn: () => Promise<AppStatus>) => void }) {
  const { status, run } = props;
  if (status.ai.mode === 'mock')
    return (
      <p className="quiet small" data-testid="ai-models-off">
        AI models: choose a service above to pick a model for each part of the game.
      </p>
    );
  const price = (c: { input: number; output: number }) => '$' + c.input + ' / $' + c.output;
  return (
    <div className="ai-models" data-testid="ai-models">
      <div className="keyname">AI models</div>
      <p className="quiet small">
        Each part of the game can use its own model. Prices are per million tokens (in / out). By
        default everything uses the cheapest model of the service above.
      </p>
      {status.ai.models.map((f) => {
        const value = f.chosen ? f.provider + '|' + f.model : '';
        const cheapest = f.choices.find((c) => c.provider === status.ai.mode);
        return (
          <div className="row ai-model-row" key={f.job}>
            <span className="ai-model-name">
              {f.name}
              <span className="quiet small"> {f.about}</span>
            </span>
            <select
              aria-label={'Model for ' + f.name}
              data-testid={'model-' + f.job}
              value={value}
              onChange={(e) => {
                const v = e.target.value;
                const [provider, model] = v.split('|');
                run(() =>
                  api.setModel(
                    f.job,
                    v ? { provider: provider as KeyProvider, model: model! } : null,
                  ),
                );
              }}
            >
              <option value="">
                Default: {cheapest ? cheapest.name + ' (' + price(cheapest) + ')' : 'cheapest'}
              </option>
              {f.choices.map((c) => (
                <option key={c.provider + '|' + c.model} value={c.provider + '|' + c.model}>
                  {SERVICE_NAMES[c.provider] ?? c.provider}: {c.name} ({price(c)})
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}

export function Settings(props: {
  status: AppStatus;
  onStatus: (s: AppStatus) => void;
  onError: (m: string) => void;
  onClose: () => void;
}) {
  const { status } = props;
  const [keys, setKeys] = useState<Record<KeyProvider, string>>({
    anthropic: '',
    openai: '',
    deepseek: '',
  });
  const run = async (fn: () => Promise<AppStatus>) => {
    try {
      props.onStatus(await fn());
    } catch (err) {
      props.onError((err as Error).message);
    }
  };
  return (
    <section className="frame panel settings">
      <div className="row spread">
        <Ribbon>Settings</Ribbon>
        <button className="ghost" onClick={props.onClose}>
          Close
        </button>
      </div>
      <div className="row">
        <label htmlFor="ai-mode" className="keyname">
          Story written by
        </label>
        <select
          id="ai-mode"
          value={status.ai.mode}
          onChange={(e) => void run(() => api.setAiMode(e.target.value as AiMode))}
        >
          <option value="mock">Mock (free, offline)</option>
          {KEY_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id} disabled={!status.ai.keys[p.id]}>
              {p.label}
              {status.ai.keys[p.id] ? '' : ' (add a key first)'}
            </option>
          ))}
        </select>
      </div>
      {KEY_PROVIDERS.map((p) => (
        <div className="row" key={p.id}>
          <span className="keyname">{p.label}</span>
          <input
            type="password"
            aria-label={`${p.label} API key`}
            value={keys[p.id]}
            onChange={(e) => setKeys({ ...keys, [p.id]: e.target.value })}
            placeholder={status.ai.keys[p.id] ? 'Key saved' : 'Paste API key'}
          />
          <button
            disabled={!keys[p.id]}
            onClick={() =>
              void run(async () => {
                const s = await api.setApiKey(p.id, keys[p.id]);
                setKeys({ ...keys, [p.id]: '' });
                return s;
              })
            }
          >
            Save
          </button>
          {status.ai.keys[p.id] && (
            <button onClick={() => void run(() => api.setApiKey(p.id, null))}>Remove</button>
          )}
        </div>
      ))}
      <AiModels status={status} run={run} />
      <div className="row music-row" data-testid="music">
        <label htmlFor="music-volume" className="keyname">
          Menu music
        </label>
        <input
          id="music-volume"
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(status.music.volume * 100)}
          disabled={status.music.muted}
          onChange={(e) => {
            const volume = Number(e.target.value) / 100;
            void run(() => api.setMusic({ volume, muted: status.music.muted }));
          }}
        />
        <span className="quiet small music-pct">{Math.round(status.music.volume * 100)}%</span>
        <label className="check">
          <input
            type="checkbox"
            aria-label="Mute music"
            checked={status.music.muted}
            onChange={(e) => {
              const muted = e.target.checked;
              void run(() => api.setMusic({ volume: status.music.volume, muted }));
            }}
          />
          <span>Mute</span>
        </label>
      </div>
      <label className="row check" data-testid="roll-at-once">
        <input
          type="checkbox"
          checked={status.rollAtOnce}
          onChange={(e) => {
            const on = e.target.checked;
            void run(() => api.setRollAtOnce(on));
          }}
        />
        <span>
          Always roll at once. Skips the odds card before each reply; your reply still shows every
          modifier afterwards.
        </span>
      </label>
      <p className="quiet small">
        AI: {aiLabel(status.ai.mode)}. Keys are encrypted with Windows' own protection (
        {status.ai.keyStorage}) and never leave this computer except to the AI service you choose.
        Real AI calls cost money; each life has a cost limit.
      </p>
      <p className="quiet small">
        v{status.appVersion} {status.packaged ? '' : '(dev)'} · lore {status.lore.version} · data{' '}
        {status.dataDir}
      </p>
    </section>
  );
}
