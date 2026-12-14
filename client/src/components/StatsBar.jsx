import { STATUSES } from '../api/client';

export default function StatsBar({ stats, active, onSelect }) {
  if (!stats) return null;
  return (
    <section className="stats">
      <button className={`stat ${!active ? 'active' : ''}`} onClick={() => onSelect('')}>
        <strong>{stats.total}</strong>
        <span>All</span>
      </button>
      {STATUSES.map((s) => (
        <button
          key={s}
          className={`stat status-${s.toLowerCase()} ${active === s ? 'active' : ''}`}
          onClick={() => onSelect(active === s ? '' : s)}
        >
          <strong>{stats.byStatus[s]}</strong>
          <span>{s}</span>
        </button>
      ))}
      <div className="stat static">
        <strong>{stats.responseRate}%</strong>
        <span>Response rate</span>
      </div>
    </section>
  );
}
