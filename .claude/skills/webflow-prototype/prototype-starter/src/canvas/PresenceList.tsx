// PROTOTYPE-ONLY: who is working on the prototype, and on what — a small
// list in the canvas's corner, from kit's parts (Swatch for each agent's
// colour, Dot for working/idle).
import { Dot, Swatch } from '@weftly/components';
import { CURSOR_MS, ago, colorOf, labelOf, type Agent } from './presence';

/** The toolbar's avatars, in kit's avatar style (w-avs / w-av), each in the agent's colour; a click goes to it (as in Figma). */
export function PresenceAvatars({ agents, onGo }: { agents: readonly Agent[]; onGo: (a: Agent) => void }) {
  if (!agents.length) return null;
  const people = agents
    .map((a) => ({ a, name: labelOf(a, agents), live: a.state === 'working' && Date.now() - a.at < CURSOR_MS }))
    .sort((x, y) => Number(y.live) - Number(x.live));
  return (
    <div className="w-avs" role="list" aria-label="Who is working">
      {people.map(({ a, name, live }) => (
        <button
          type="button"
          key={a.id}
          role="listitem"
          className={`w-av round ${live ? 'live' : 'idle'}`}
          style={{ background: colorOf(a.id), color: '#fff', border: 0, cursor: 'pointer' }}
          title={`${name} · ${a.status ?? (a.state === 'idle' ? 'Waiting' : 'Working')} · click to go there`}
          aria-label={`Go to ${name}`}
          onClick={() => onGo(a)}
        >
          <span className="tx">{(name.trim().charAt(0) || '?').toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}

export function PresenceList({ agents, onGo }: { agents: readonly Agent[]; onGo: (a: Agent) => void }) {
  if (!agents.length) return null;
  return (
    <div className="cv-presence" role="status" aria-live="polite" aria-label="Who is working">
      {agents.map((a) => (
        <button type="button" key={a.id} className="cv-presence-row" data-idle={a.state === 'idle' ? '' : undefined} aria-label={`Go to ${labelOf(a, agents)}`} onClick={() => onGo(a)}>
          <Swatch color={colorOf(a.id)} />
          <span className="cv-presence-text">
            <span className="cv-presence-line">
              <span className="cv-strong">{labelOf(a, agents)}</span>
              <Dot tone={a.state === 'working' ? 'ok' : 'neutral'} />
              <span className="cv-dim">{ago(a.at)}</span>
            </span>
            <span className="cv-presence-status">{a.status ?? (a.state === 'idle' ? 'Waiting' : 'Working')}</span>
            {a.task && <span className="cv-dim cv-presence-task">{a.task}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
