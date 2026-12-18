/** "Check save integrity": replays the life from its actions and says whether it matches. */
import { useState } from 'react';
import { api } from '../ui';

export function SaveCheck({ saveId }: { saveId: string }) {
  const [replay, setReplay] = useState('');
  return (
    <div className="save-check">
      <button
        className="link"
        onClick={() =>
          void api
            .verifyReplay(saveId)
            .then((r) =>
              setReplay(
                !r.ok
                  ? 'Replay check FAILED'
                  : r.skipped > 0 && r.since
                    ? `Replay OK since the update of ${new Date(r.since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} (${r.actions} actions; ${r.skipped} earlier not rechecked)`
                    : `Replay OK (${r.actions} actions)`,
              ),
            )
        }
      >
        Check save integrity
      </button>
      {replay && <small>{replay}</small>}
    </div>
  );
}
