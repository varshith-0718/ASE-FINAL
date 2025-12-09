import React, { useState } from 'react';
import { submitFeedback } from '../../api/liveFeedback';
import './FeedbackForm.css';

export default function FeedbackForm() {
  const [text, setText] = useState('');
  const [channel, setChannel] = useState('live_form');
  const [status, setStatus] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim()) return;

    setStatus('saving');
    try {
      await submitFeedback(text.trim(), { channel });
      setText('');
      setStatus('ok');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  }

  return (
    <div className="lf-form-card">
      <h1 className="lf-form-title">Submit feedback</h1>
      <p className="lf-form-subtitle">
        Drop raw user comments here. They’ll be batched into 5-minute datasets and analyzed by your main pipeline.
      </p>

      <form onSubmit={handleSubmit} className="lf-form">
        <label className="lf-label">
          Feedback
          <textarea
            className="lf-textarea"
            rows={5}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Describe the bug, request or experience…"
          />
        </label>

        <label className="lf-label">
          Channel
          <select
            className="lf-select"
            value={channel}
            onChange={e => setChannel(e.target.value)}
          >
            <option value="live_form">Internal form</option>
            <option value="support">Support</option>
            <option value="survey">Survey</option>
            <option value="app_store">App Store</option>
          </select>
        </label>

        <button
          type="submit"
          className="lf-submit-btn"
          disabled={status === 'saving' || !text.trim()}
        >
          {status === 'saving' ? 'Submitting…' : 'Submit'}
        </button>

        {status === 'ok' && <div className="lf-status lf-status--ok">Saved.</div>}
        {status === 'error' && <div className="lf-status lf-status--err">Failed, try again.</div>}
      </form>
    </div>
  );
}