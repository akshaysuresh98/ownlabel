/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export function Suggestions({ questions, onChoose }: { questions: string[]; onChoose(question: string): void }) {
  if (!questions.length) return null;
  return (
    <div className="suggestions">
      <p className="note">For example</p>
      <ul>
        {questions.map((question) => (
          <li key={question}>
            <button type="button" className="link" onClick={() => onChoose(question)}>
              {question}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
