/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { type DragEvent, useEffect, useReducer, useRef, useState } from 'react';
import { brand } from '../brand.config';
import type { ServerStatus } from '../lib/events';
import { Answer } from './components/Answer';
import { Name } from './components/Name';
import { Printout } from './components/Printout';
import { Report } from './components/Report';
import { Sample } from './components/Sample';
import { Setup } from './components/Setup';
import { Thread } from './components/Thread';
import { type Example, loadExample } from './lib/example';
import { type DataFile, addFile, nameOfData, readFiles } from './lib/files';
import { type AnalysisRequest, analyze, cancel, newId } from './lib/run';
import { type Turn, headlineOf, loadSession, reduceSession, saveSession } from './lib/session';

export function App() {
  const [files, setFiles] = useState<DataFile[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [session, dispatch] = useReducer(reduceSession, null, loadSession);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [example, setExample] = useState<Example | null>(null);
  const [isExample, openExample] = useExampleAddress();
  const running = useRef<{ id: string; controller: AbortController } | null>(null);

  const shown = session?.turns.find((turn) => turn.id === session.shownId);
  const isRunning = session?.turns.some((turn) => turn.status === 'running') ?? false;

  const checkServer = () => {
    fetch('/api/status')
      .then((response) => (response.ok ? response.json() : null))
      .then(setStatus)
      .catch(() => setStatus(null));
  };
  useEffect(() => {
    checkServer();
    loadExample().then(setExample, () => {});
  }, []);

  // While an answer comes in, it changes many times a second. Saving it when it ends or the page goes away is enough.
  useEffect(() => {
    if (!isRunning) saveSession(session);
    const save = () => saveSession(session);
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, [session, isRunning]);

  useTitle(isExample ? null : shown);
  useFocusOnAnswer(shown);

  const run = async (id: string, request: Omit<AnalysisRequest, 'generationId'>) => {
    const controller = new AbortController();
    running.current = { id, controller };
    try {
      for await (const event of analyze({ ...request, generationId: id }, controller.signal)) {
        dispatch({ type: 'event', id, event, now: Date.now() });
      }
      dispatch({ type: 'end', id, status: 'done', now: Date.now() });
    } catch (error) {
      if (controller.signal.aborted) return;
      dispatch({ type: 'end', id, status: 'failed', error: (error as Error).message, now: Date.now() });
    }
    checkServer();
  };

  const askFirst = () => {
    const id = newId();
    const datasetName = nameOfData(files);
    const columns = files.flatMap(({ table }) => table?.columns ?? []).map(({ name, type }) => ({ name, type }));
    dispatch({ type: 'start', id, question: question.trim(), datasetName, columns, now: Date.now() });
    run(id, { question: question.trim(), datasetName, files: files.map(({ name, content, gsUri }) => (gsUri ? { name, gsUri } : { name, content })) });
  };

  const askMore = (followUp: string, replaces?: string) => {
    const { datasetName, environmentId } = session!;
    const id = newId();
    dispatch({ type: 'follow-up', id, question: followUp, replaces, now: Date.now() });
    run(id, { question: followUp, datasetName, environmentId: environmentId! });
  };

  const stop = () => {
    const { id, controller } = running.current!;
    controller.abort();
    cancel(id);
    // After the first question there is nothing to look at yet, so go back to the form, which still has everything.
    if (session!.turns.length === 1) dispatch({ type: 'close' });
    else dispatch({ type: 'end', id, status: 'stopped', now: Date.now() });
  };

  const startOver = () => {
    dispatch({ type: 'close' });
    setFiles([]);
    setProblems([]);
    setQuestion('');
  };

  const pick = async (picked: File[]) => {
    const result = await readFiles(picked, session || isExample ? [] : files);
    setProblems(result.problems);
    setFiles(result.files);
    if (session) dispatch({ type: 'close' });
    if (isExample) openExample(false);
  };

  const useExampleFile = () => {
    setFiles([example!.file]);
    setProblems([]);
    setQuestion(example!.report.question);
    if (isExample) openExample(false);
    window.scrollTo({ top: 0 });
  };

  const insertColumn = (name: string) => {
    setQuestion((text) => (text.trim() ? `${text.trimEnd()} ${name}` : name));
  };

  /** What can be done about a question that did not get an answer. */
  const answerFor = (turn: Turn) => {
    const isFirst = session!.turns.length === 1;
    const canRetry = isFirst ? files.length > 0 : session!.environmentId !== null;
    const last = session!.turns.findLast(({ report }) => report);
    return (
      <Answer
        key={turn.id}
        turn={turn}
        onStop={stop}
        onRetry={canRetry ? () => (isFirst ? askFirst() : askMore(turn.question, turn.id)) : undefined}
        back={
          last ? (
            <button type="button" className="button" onClick={() => dispatch({ type: 'show', id: last.id })}>
              Back to the last report
            </button>
          ) : (
            <button type="button" className="button" onClick={() => dispatch({ type: 'close' })}>
              {files.length ? 'Change the question or the files' : 'Start again'}
            </button>
          )
        }
      />
    );
  };

  const [isDragging, dropHandlers] = useDrop(pick, !isRunning);

  return (
    <main className={isDragging ? 'paper is-dragging' : 'paper'} {...dropHandlers}>
      <section className="stub" aria-label="Your question">
        <Name />
        {isExample ? (
          <div className="setup">
            <h2 className="stub-title">This is an example</h2>
            <p>It shows what comes back for a small file and one question. The file has 12 weeks of sales from a bakery with three branches.</p>
            <button type="button" className="button is-main is-wide" onClick={() => openExample(false)}>
              Use your own data
            </button>
            {example && (
              <button type="button" className="button is-wide" onClick={useExampleFile}>
                Try it with this file
              </button>
            )}
          </div>
        ) : session ? (
          <Thread session={session} onShow={(id) => dispatch({ type: 'show', id })} onAsk={askMore} onClose={startOver} />
        ) : (
          <Setup
            files={files}
            problems={problems}
            question={question}
            status={status}
            onPick={pick}
            onCloudFile={(file) => setFiles(addFile(files, file))}
            onRemove={(name) => setFiles(files.filter((file) => file.name !== name))}
            onQuestion={setQuestion}
            onRun={askFirst}
          />
        )}
      </section>

      <section id="sheet" className="sheet" aria-label={shown || isExample ? 'The answer' : 'Your data'}>
        {isExample ? (
          example && <Report turn={{ question: example.report.question, steps: [] }} report={example.report} />
        ) : shown ? (
          <>
            {answerFor(shown)}
            {shown.report && !isRunning && session?.environmentId && (
              <button type="button" className="button to-follow-up" onClick={() => document.querySelector<HTMLElement>('#follow-up textarea')?.focus()}>
                Ask a follow-up question
              </button>
            )}
          </>
        ) : files.length ? (
          <Printout files={files} question={question} onInsert={insertColumn} />
        ) : (
          example && <Sample example={example} onOpen={() => openExample(true)} onUse={useExampleFile} />
        )}
      </section>
      {isDragging && (
        <p className="drop-here" role="status">
          Drop it to add it
        </p>
      )}
    </main>
  );
}

/** The example has an address of its own, ?example, so that it can be shared and the Back button leaves it. */
function useExampleAddress(): [boolean, (isOpen: boolean) => void] {
  const read = () => new URLSearchParams(window.location.search).has('example');
  const [isOpen, setIsOpen] = useState(read);
  useEffect(() => {
    const update = () => setIsOpen(read());
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  const open = (next: boolean) => {
    window.history.pushState(null, '', next ? '?example' : window.location.pathname);
    setIsOpen(next);
    window.scrollTo({ top: 0 });
  };
  return [isOpen, open];
}

/** Says in the tab when an answer is ready, for people who went to do something else. */
function useTitle(shown: Turn | null | undefined): void {
  const original = useRef(document.title);
  const status = shown?.status;
  const headline = shown?.report ? headlineOf(shown.report, shown.question) : '';
  useEffect(() => {
    document.title = status === 'running' ? `Working on it: ${brand.name}` : status === 'done' ? `${headline}: ${brand.name}` : original.current;
  }, [status, headline]);
}

/** Moves to the answer when a question starts or ends. On a phone it is below the form. */
function useFocusOnAnswer(shown: Turn | undefined): void {
  const state = shown ? `${shown.id} ${shown.status}` : '';
  const previous = useRef(state);
  useEffect(() => {
    if (previous.current === state) return;
    const hadAnswer = previous.current !== '';
    previous.current = state;
    if (state) {
      document.getElementById('answer')?.focus({ preventScroll: true });
      document.getElementById('sheet')?.scrollIntoView();
    }
    else if (hadAnswer) window.scrollTo({ top: 0 });
  }, [state]);
}

/** Lets people drop files anywhere on the page. */
function useDrop(onDrop: (files: File[]) => void, isAllowed: boolean) {
  const [isDragging, setIsDragging] = useState(false);
  // The browser reports entering and leaving for every element on the way.
  const depth = useRef(0);
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');
  const handlers = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current++;
      setIsDragging(isAllowed);
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = isAllowed ? 'copy' : 'none';
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setIsDragging(false);
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current = 0;
      setIsDragging(false);
      if (isAllowed) onDrop([...event.dataTransfer.files]);
    },
  };
  return [isDragging, handlers] as const;
}
