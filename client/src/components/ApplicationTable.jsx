import { STATUSES } from '../api/client';

// Applied dates are calendar days stored as UTC midnight, so format them in UTC
// to avoid showing the previous day in time zones behind UTC.
const fmt = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : '—';

export default function ApplicationTable({ items, onEdit, onDelete, onStatusChange }) {
  if (!items.length) {
    return <p className="empty muted">No applications found. Add your first one!</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Company</th>
            <th>Role</th>
            <th>Location</th>
            <th>Applied</th>
            <th>Status</th>
            <th aria-label="actions" />
          </tr>
        </thead>
        <tbody>
          {items.map((a) => (
            <tr key={a._id}>
              <td>
                {a.jobUrl ? <a href={a.jobUrl} target="_blank" rel="noreferrer">{a.company}</a> : a.company}
                {a.notes && <div className="muted small clamp">{a.notes}</div>}
              </td>
              <td>{a.role}</td>
              <td>{a.location || '—'}</td>
              <td>{fmt(a.appliedDate)}</td>
              <td>
                <select
                  className={`pill status-${a.status.toLowerCase()}`}
                  value={a.status}
                  onChange={(e) => onStatusChange(a, e.target.value)}
                  aria-label={`Status for ${a.company}`}
                >
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </td>
              <td className="row-actions">
                <button className="btn ghost sm" onClick={() => onEdit(a)}>Edit</button>
                <button className="btn danger sm" onClick={() => onDelete(a)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
