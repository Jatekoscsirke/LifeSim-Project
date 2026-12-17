/** The last moment before an old-age death (D69): how you meet it, and last words. */
import { useState } from 'react';
import type { YearCardView } from '../../../shared/api';

export function LastMoment(props: {
  deathbed: NonNullable<YearCardView['profile']['deathbed']>;
  busy: boolean;
  onChoose: (facing: string, words: string) => void;
}) {
  const [words, setWords] = useState('');
  return (
    <div className="yc-backdrop" role="dialog" aria-modal="true" aria-label="Your last moment">
      <div className="yc frame last-moment" data-testid="last-moment">
        <div className="yc-head">
          <small>The last moment</small>
          <h2>{props.deathbed.prompt}</h2>
        </div>
        <label className="lm-words">
          <span className="quiet small">Last words (optional)</span>
          <input
            data-testid="last-words"
            maxLength={300}
            value={words}
            placeholder="Say something, or nothing at all…"
            onChange={(e) => setWords(e.target.value)}
          />
        </label>
        <div className="lm-grid">
          {props.deathbed.facings.map((f) => (
            <button
              key={f.id}
              className="lm-choice"
              data-testid={`facing-${f.id}`}
              disabled={props.busy}
              onClick={() => props.onChoose(f.id, words)}
            >
              <b>{f.label}</b>
              <i>“{f.line}”</i>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
