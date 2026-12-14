import { useEffect, useState } from 'react';
import { applicationsApi, parseError } from '../api/client';
import StatsBar from '../components/StatsBar';
import ApplicationTable from '../components/ApplicationTable';
import ApplicationForm from '../components/ApplicationForm';

export default function Dashboard() {
  const [filters, setFilters] = useState({ status: '', search: '', sort: 'newest', page: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, app = edit
  const [reloadCount, setReloadCount] = useState(0);
  const [loadedKey, setLoadedKey] = useState(null);

  // Every filter change or explicit reload is a new request; "loading" means
  // the latest request has not finished yet.
  const requestKey = `${JSON.stringify(filters)}#${reloadCount}`;
  const loading = loadedKey !== requestKey;
  const load = () => setReloadCount((n) => n + 1);

  useEffect(() => {
    // Ignore responses that arrive after a newer request started
    // (e.g. fast typing or paging), so stale data never overwrites fresh data.
    let stale = false;
    Promise.all([applicationsApi.list({ ...filters, limit: 10 }), applicationsApi.stats()])
      .then(([list, s]) => {
        if (stale) return;
        setData(list);
        setStats(s);
        setError('');
      })
      .catch((err) => !stale && setError(parseError(err).message))
      .finally(() => !stale && setLoadedKey(requestKey));
    return () => {
      stale = true;
    };
  }, [filters, requestKey]);

  // Close the modal with Escape.
  useEffect(() => {
    if (!editing) return undefined;
    const onKey = (e) => e.key === 'Escape' && setEditing(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing]);

  // Debounce search so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 }));
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const update = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));

  const save = async (payload) => {
    if (editing?._id) await applicationsApi.update(editing._id, payload);
    else await applicationsApi.create(payload);
    setEditing(null);
    load();
  };

  const remove = async (app) => {
    if (!window.confirm(`Delete application to ${app.company}?`)) return;
    try {
      await applicationsApi.remove(app._id);
      // Step back a page if we just deleted the last row on it.
      if (data.items.length === 1 && filters.page > 1) update({ page: filters.page - 1 });
      else load();
    } catch (err) {
      setError(parseError(err).message);
    }
  };

  const changeStatus = async (app, status) => {
    try {
      await applicationsApi.update(app._id, { status });
      load();
    } catch (err) {
      setError(parseError(err).message);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>My applications</h1>
        <button className="btn primary" onClick={() => setEditing({})}>+ Add application</button>
      </div>

      <StatsBar stats={stats} active={filters.status} onSelect={(status) => update({ status })} />

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search company, role or location…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select value={filters.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="company">Company A–Z</option>
        </select>
      </div>

      {error && <div className="alert">{error} <button className="link" onClick={load}>Retry</button></div>}

      <div className={`card ${loading ? 'loading' : ''}`}>
        <ApplicationTable items={data.items} onEdit={setEditing} onDelete={remove} onStatusChange={changeStatus} />
        {data.pages > 1 && (
          <div className="pager">
            <button className="btn ghost sm" disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })}>
              ← Prev
            </button>
            <span className="muted">Page {filters.page} of {data.pages} · {data.total} total</span>
            <button className="btn ghost sm" disabled={filters.page >= data.pages} onClick={() => update({ page: filters.page + 1 })}>
              Next →
            </button>
          </div>
        )}
      </div>

      {editing && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className="modal card">
            <ApplicationForm initial={editing._id ? editing : null} onSubmit={save} onCancel={() => setEditing(null)} />
          </div>
        </div>
      )}
    </>
  );
}
