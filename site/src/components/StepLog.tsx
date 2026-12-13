import { useEffect, useRef } from 'react';

/* Messages of every step up to the current one; the newest stays in view. */
export function StepLog({ messages, kinds }: { messages: string[]; kinds: string[] }) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  return (
    <div className="panel">
      <h4>Log</h4>
      <ol className="log" ref={box} start={0} aria-live="polite">
        {messages.map((m, i) => (
          <li key={i} className={`${kinds[i]}${i === messages.length - 1 ? ' latest' : ''}`}>{m}</li>
        ))}
      </ol>
    </div>
  );
}
