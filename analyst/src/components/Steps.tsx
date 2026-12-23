/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatTime } from '../lib/format';
import type { Step } from '../lib/session';
import { stageOf, subjectOf } from '../lib/steps';
import { Markdown } from './Markdown';

/** Everything that happened, in order. Code and output open on a click. */
export function Steps({ steps, isLive = false }: { steps: Step[]; isLive?: boolean }) {
  return (
    <ol className="steps">
      {steps.map((step, i) => (
        <li key={i}>
          <span className="time">{formatTime(step.at)}</span>
          <StepBody step={step} isLast={isLive && i === steps.length - 1} />
        </li>
      ))}
      {isLive && (
        <li aria-hidden="true">
          <span />
          <span className="cursor" />
        </li>
      )}
    </ol>
  );
}

function StepBody({ step, isLast }: { step: Step; isLast: boolean }) {
  const { kind, text, file, output } = step;
  if (kind === 'note') return <p>{text}</p>;
  if (kind === 'text') return <Markdown>{text}</Markdown>;
  if (kind === 'thinking') {
    // The newest thought is worth reading while there is nothing else to see.
    return (
      <details open={isLast}>
        <summary>Thinking</summary>
        <Markdown>{text}</Markdown>
      </details>
    );
  }
  const subject = subjectOf(text) || file;
  return (
    <details>
      <summary>
        <strong>{stageOf(text) ?? (file ? 'Working on a file' : 'Running code')}</strong>
        {subject && <span className="subject">{subject}</span>}
      </summary>
      {text && (
        <>
          <h4>{file ? `Code in ${file}` : 'Code'}</h4>
          <pre tabIndex={0}>{text}</pre>
        </>
      )}
      {output !== undefined && (
        <>
          <h4>Output</h4>
          <pre tabIndex={0}>{output.trim() || 'Nothing was printed.'}</pre>
        </>
      )}
    </details>
  );
}
