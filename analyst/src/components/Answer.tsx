/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatTime } from '../lib/format';
import type { Turn } from '../lib/session';
import { Report } from './Report';
import { Steps } from './Steps';

interface Props {
  turn: Turn;
  onStop(): void;
  /** Missing when the files are gone, for example after a reload. */
  onRetry?(): void;
  /** Another way out: to the form, or to the last report. */
  back: ReactNode;
}

/** What the page shows for one question: the work, the report, or what went wrong. */
export function Answer({ turn, onStop, onRetry, back }: Props) {
  if (turn.status === 'running') return <Running turn={turn} onStop={onStop} />;
  if (turn.report) return <Report turn={turn} report={turn.report} />;
  return (
    <article className="report">
      <header className="report-head">
        <p className="question">{turn.question}</p>
        <h1 tabIndex={-1} id="answer">
          {turn.error ? 'This was not finished' : 'You stopped this one'}
        </h1>
        {turn.error && (
          <p className="problem" role="alert">
            {turn.error}
          </p>
        )}
        <div className="downloads">
          {onRetry && (
            <button type="button" className="button is-main" onClick={onRetry}>
              Try again
            </button>
          )}
          {back}
        </div>
      </header>
      {turn.steps.length > 0 && (
        <section>
          <h2>What happened until then</h2>
          <Steps steps={turn.steps} />
        </section>
      )}
    </article>
  );
}

function Running({ turn: { question, stage, steps, startedAt }, onStop }: { turn: Turn; onStop(): void }) {
  useFollowing(steps);
  return (
    <article className="report">
      <header className="report-head">
        <p className="question">{question}</p>
        <div className="progress">
          <h1 tabIndex={-1} id="answer" aria-live="polite">
            {stage}
          </h1>
          <Clock startedAt={startedAt} />
          <button type="button" className="button is-stop" onClick={onStop}>
            Stop
          </button>
        </div>
      </header>
      <Steps steps={steps} isLive />
    </article>
  );
}

function Clock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="clock" role="timer" aria-label="Time so far">
      {formatTime(Math.max(0, Math.round((now - startedAt) / 1000)))}
    </span>
  );
}

/** Keeps the newest step in view, unless somebody has scrolled up to read. */
function useFollowing(steps: unknown): void {
  const isAtEnd = useRef(true);
  useEffect(() => {
    const check = () => {
      isAtEnd.current = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 120;
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  useLayoutEffect(() => {
    if (isAtEnd.current) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [steps]);
}
