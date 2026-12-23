/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type FormEvent, useId, useRef, useState } from 'react';
import { MAX_QUESTION_LENGTH } from '../../lib/limits';
import { type Session, type Turn, headlineOf } from '../lib/session';
import { followUps } from '../lib/suggest';
import { Suggestions } from './Suggestions';

interface Props {
  session: Session;
  onShow(id: string): void;
  onAsk(question: string): void;
  onClose(): void;
}

/** The questions so far, each with its answer in one line, and room for the next one. */
export function Thread({ session, onShow, onAsk, onClose }: Props) {
  const { turns, shownId, datasetName, columns, environmentId } = session;
  const [question, setQuestion] = useState('');
  const [isEmpty, setIsEmpty] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const isRunning = turns.some((turn) => turn.status === 'running');
  const lastReport = turns.findLast((turn) => turn.report)?.report;

  const ask = (event: FormEvent) => {
    event.preventDefault();
    setIsEmpty(!question.trim());
    if (!question.trim()) return field.current!.focus();
    onAsk(question.trim());
    setQuestion('');
  };

  return (
    <div className="thread">
      <h2>{datasetName}</h2>
      <ol className="turns">
        {turns.map((turn) => (
          <li key={turn.id}>
            <button type="button" aria-current={turn.id === shownId ? 'true' : undefined} onClick={() => onShow(turn.id)}>
              <span>{turn.question}</span>
              <span className="note">{answerOf(turn)}</span>
            </button>
          </li>
        ))}
      </ol>

      {isRunning && <p className="note">This can take a few minutes. You can do something else, and this tab will say when the answer is there.</p>}
      {!isRunning && lastReport && environmentId && (
        <form className="field" onSubmit={ask} noValidate id="follow-up">
          <label htmlFor={id} className="heading">
            Ask a follow-up question
          </label>
          <textarea
            ref={field}
            id={id}
            rows={2}
            maxLength={MAX_QUESTION_LENGTH}
            value={question}
            aria-invalid={isEmpty && !question.trim()}
            aria-describedby={`${id}-problem`}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) ask(event);
            }}
          />
          <div id={`${id}-problem`} role="alert">
            {isEmpty && !question.trim() && <p className="problem">Write a question first, or choose one below.</p>}
          </div>
          <button type="submit" className="button is-main">
            Ask
          </button>
          <Suggestions
            questions={followUps(lastReport, datasetName, columns)}
            onChoose={(suggestion) => {
              setQuestion(suggestion);
              field.current!.focus();
            }}
          />
        </form>
      )}
      {!isRunning && (
        <button type="button" className="button" onClick={onClose}>
          Start with other data
        </button>
      )}
    </div>
  );
}

function answerOf({ status, report, question, error }: Turn): string {
  if (status === 'running') return 'Working on it';
  if (report) return headlineOf(report, question) === question ? 'Answered' : headlineOf(report, question);
  return status === 'stopped' && !error ? 'Stopped' : 'Not finished';
}
