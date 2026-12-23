/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { brand } from '../../brand.config';
import { type ChatTurn, sendChatMessage } from '../lib/chat';

const { name, greeting, suggestions } = brand.assistant;

interface AssistantProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Stays mounted while it is closed, so the conversation is still there when it opens again. */
export function Assistant({ isOpen, onClose }: AssistantProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([{ role: 'assistant', text: greeting }]);
  const [draft, setDraft] = useState('');
  const [isWaiting, setIsWaiting] = useState(false);
  const [problem, setProblem] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    field.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [turns, isWaiting, problem, isOpen]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || isWaiting) return;
    setProblem('');
    setDraft('');
    setTurns((current) => [...current, { role: 'user', text: message }]);
    setIsWaiting(true);
    try {
      const reply = await sendChatMessage(turns, message);
      setTurns((current) => [...current, { role: 'assistant', text: reply }]);
    } catch (error) {
      // Put the message back, so nothing the shopper typed is lost.
      setTurns((current) => current.slice(0, -1));
      setDraft(message);
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setIsWaiting(false);
      field.current?.focus();
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  if (!isOpen) return null;

  return (
    <section
      className="chat"
      role="dialog"
      aria-label={name}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <div className="chat-head">
        <h2>{name}</h2>
        <button type="button" className="text-button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="chat-log" ref={log} role="log" aria-live="polite" tabIndex={0} aria-label="Conversation">
        {turns.map((turn, index) => (
          <p key={index} className="turn" data-role={turn.role}>
            <span className="visually-hidden">{turn.role === 'user' ? 'You: ' : `${name}: `}</span>
            {turn.text}
          </p>
        ))}
        {isWaiting && (
          <p className="turn waiting" data-role="assistant">
            <span className="visually-hidden">Writing a reply</span>
            <i />
            <i />
            <i />
          </p>
        )}
        {problem && <p className="chat-problem">{problem}</p>}
      </div>
      {turns.length === 1 && !isWaiting && (
        <ul className="suggestions">
          {suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button type="button" onClick={() => void send(suggestion)}>
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="chat-form" onSubmit={onSubmit}>
        <label htmlFor="chat-message" className="visually-hidden">
          Your question
        </label>
        <input
          id="chat-message"
          ref={field}
          value={draft}
          maxLength={1000}
          autoComplete="off"
          placeholder="Ask a question"
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" className="button" disabled={isWaiting || !draft.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
