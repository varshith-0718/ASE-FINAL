import React, { useEffect, useState } from 'react';
import { listFeedback } from '../../api/liveFeedback';
import './FeedbackTable.css';

export default function FeedbackTable() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await listFeedback(200);
      setRows(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="lf-table-card">
      <div className="lf-table-header">
        <div>
          <h1 className="lf-table-title">Recent feedback</h1>
          <p className="lf-table-subtitle">
            Latest items submitted via the live form. Times are in server timezone.
          </p>
        </div>
        <button className="lf-refresh-btn" onClick={load} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <div className="lf-table-wrapper">
        <table className="lf-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Channel</th>
              <th>Feedback</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id || r._id}>
                <td>{r.ts ? new Date(r.ts).toLocaleString() : '-'}</td>
                <td>{r.source || 'unknown'}</td>
                <td>{r.text}</td>
              </tr>
            ))}
            {!rows.length && !loading && (
              <tr>
                <td colSpan={3} className="lf-empty">
                  No feedback yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}