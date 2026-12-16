/** The Life Log: every event of the life except the scene beats. */
import type { EventLogEntry } from '@hollow/shared';
import { Ribbon } from '../ui';

export function LifeLog({ log }: { log: EventLogEntry[] }) {
  return (
    <div className="scroll-area">
      <Ribbon>Life Log</Ribbon>
      <ul className="lifelog">
        {log
          .filter((e) => e.kind !== 'scene')
          .map((e) => (
            <li key={e.seq}>
              <small>
                {e.year} · age {e.age}
              </small>
              {e.summary}
            </li>
          ))}
      </ul>
    </div>
  );
}
