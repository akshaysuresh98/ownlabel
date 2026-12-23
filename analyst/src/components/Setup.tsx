/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type FormEvent, useId, useRef, useState } from 'react';
import { brand } from '../../brand.config';
import type { ServerStatus } from '../../lib/events';
import { MAX_FILE_BYTES, MAX_QUESTION_LENGTH } from '../../lib/limits';
import { type DataFile, readCloudAddress } from '../lib/files';
import { count, formatSize } from '../lib/format';
import { firstQuestions } from '../lib/suggest';
import { Suggestions } from './Suggestions';

interface Props {
  files: DataFile[];
  problems: string[];
  question: string;
  status: ServerStatus | null;
  onPick(files: File[]): void;
  onCloudFile(file: DataFile): void;
  onRemove(name: string): void;
  onQuestion(question: string): void;
  onRun(): void;
}

/** Where a file and a question come together. */
export function Setup({ files, problems, question, status, onPick, onCloudFile, onRemove, onQuestion, onRun }: Props) {
  const [missing, setMissing] = useState<'file' | 'question' | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const suggestions = files.flatMap(({ table }) => (table ? firstQuestions(table.columns) : [])).slice(0, 3);

  const run = (event: FormEvent) => {
    event.preventDefault();
    if (!files.length) {
      setMissing('file');
      picker.current!.focus();
    } else if (!question.trim()) {
      setMissing('question');
      field.current!.focus();
    } else {
      onRun();
    }
  };
  const isMissing = { file: missing === 'file' && !files.length, question: missing === 'question' && !question.trim() };
  const left = status?.limit != null ? Math.max(0, status.limit - status.used) : null;

  return (
    <form className="setup" onSubmit={run} noValidate>
      <h1>{brand.intro.title}</h1>
      <p>{brand.intro.text}</p>
      {status?.problem && (
        <p className="not-ready">
          <strong>This server is not ready to run an analysis.</strong> If it is yours, this is what to do: {status.problem} Until then, you can look at the example.
        </p>
      )}

      <div className="field">
        <h2 id={`${id}-files`}>Your data</h2>
        {files.length > 0 && (
          <ul className="files">
            {files.map(({ name, size, table }) => (
              <li key={name}>
                <span>
                  <strong>{name}</strong>
                  <span className="note">{table ? `${count(table.rows.length, 'row')}, ${count(table.columns.length, 'column')}, ${formatSize(size!)}` : 'From Google Cloud Storage'}</span>
                </span>
                <button type="button" className="link" onClick={() => onRemove(name)} aria-label={`Remove ${name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="picker">
          <input
            ref={picker}
            id={`${id}-picker`}
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            multiple
            aria-describedby={`${id}-files-problem`}
            onChange={(event) => {
              onPick([...event.target.files!]);
              event.target.value = '';
            }}
          />
          <label htmlFor={`${id}-picker`} className="button">
            {files.length ? 'Add another CSV file' : 'Choose a CSV file'}
          </label>
          <span className="note">or drop it anywhere on this page</span>
        </p>
        <div id={`${id}-files-problem`} role="alert">
          {problems.map((problem) => (
            <p key={problem} className="problem">
              {problem}
            </p>
          ))}
          {isMissing.file && <p className="problem">Add a CSV file first.</p>}
        </div>
        <CloudFile onAdd={onCloudFile} />
      </div>

      <div className="field">
        <label htmlFor={`${id}-question`} className="heading">
          Your question
        </label>
        <textarea
          ref={field}
          id={`${id}-question`}
          rows={3}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder={brand.questionHint}
          value={question}
          aria-invalid={isMissing.question}
          aria-describedby={`${id}-question-problem`}
          onChange={(event) => onQuestion(event.target.value)}
        />
        <div id={`${id}-question-problem`} role="alert">
          {isMissing.question && <p className="problem">Write a question first, or choose one below.</p>}
        </div>
        <Suggestions
          questions={suggestions.length ? suggestions : brand.starterQuestions}
          onChoose={(suggestion) => {
            onQuestion(suggestion);
            field.current!.focus();
          }}
        />
      </div>

      <button type="submit" className="button is-main is-wide">
        Run the analysis
      </button>
      {left !== null && <p className="note">{count(left, 'analysis', 'analyses')} left on this server today.</p>}
      {status && !status.problem && (
        <p className="note">
          {status.notice.text}
          {status.notice.links.map(({ label, href }) => (
            <span key={href}>
              {' '}
              <a href={href} target="_blank" rel="noopener noreferrer">
                {label}
              </a>
            </span>
          ))}
        </p>
      )}
    </form>
  );
}

function CloudFile({ onAdd }: { onAdd(file: DataFile): void }) {
  const [address, setAddress] = useState('');
  const [problem, setProblem] = useState('');
  const id = useId();

  const add = () => {
    const file = readCloudAddress(address);
    if (typeof file === 'string') return setProblem(file);
    onAdd(file);
    setAddress('');
    setProblem('');
  };

  return (
    <details className="cloud">
      <summary>Is your file over {formatSize(MAX_FILE_BYTES)}?</summary>
      <label htmlFor={id}>Put it in Google Cloud Storage and add its address</label>
      <div className="joined">
        <input
          id={id}
          type="text"
          inputMode="url"
          placeholder="gs://my-bucket/sales.csv"
          autoComplete="off"
          spellCheck={false}
          value={address}
          aria-invalid={problem !== ''}
          aria-describedby={`${id}-problem`}
          onChange={(event) => setAddress(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            add();
          }}
        />
        <button type="button" className="button" onClick={add}>
          Add
        </button>
      </div>
      <p id={`${id}-problem`} role="alert" className={problem ? 'problem' : undefined}>
        {problem}
      </p>
    </details>
  );
}
