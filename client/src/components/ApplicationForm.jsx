import { useState } from 'react';
import { STATUSES, parseError } from '../api/client';

// Today's date in the user's local time zone as YYYY-MM-DD (toISOString() would give the UTC day).
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const empty = {
  company: '',
  role: '',
  status: 'Applied',
  location: '',
  jobUrl: '',
  appliedDate: '',
  notes: '',
};

function toForm(app) {
  if (!app) return { ...empty, appliedDate: today() };
  return { ...empty, ...app, appliedDate: app.appliedDate?.slice(0, 10) || today() };
}

function validate(f) {
  const e = {};
  if (!f.company.trim()) e.company = 'Company is required';
  if (!f.role.trim()) e.role = 'Role is required';
  if (f.jobUrl && !/^https?:\/\/\S+\.\S+/.test(f.jobUrl)) e.jobUrl = 'Must start with http:// or https://';
  if (f.notes.length > 1000) e.notes = 'Max 1000 characters';
  return e;
}

export default function ApplicationForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    setServerError('');
    try {
      const { company, role, status, location, jobUrl, appliedDate, notes } = form;
      await onSubmit({ company, role, status, location, jobUrl, appliedDate, notes });
    } catch (err) {
      const { message, fields } = parseError(err);
      setServerError(message);
      setErrors(fields);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="app-form">
      <h2>{initial ? 'Edit application' : 'New application'}</h2>
      {serverError && <div className="alert">{serverError}</div>}
      <div className="grid-2">
        <Input label="Company *" name="company" value={form.company} onChange={set} error={errors.company} autoFocus />
        <Input label="Role *" name="role" value={form.role} onChange={set} error={errors.role} />
        <label className="field">
          <span>Status</span>
          <select name="status" value={form.status} onChange={set}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <Input label="Applied on" name="appliedDate" type="date" value={form.appliedDate} onChange={set} error={errors.appliedDate} />
        <Input label="Location" name="location" value={form.location} onChange={set} placeholder="Remote / Pune" />
        <Input label="Job URL" name="jobUrl" value={form.jobUrl} onChange={set} error={errors.jobUrl} placeholder="https://…" />
      </div>
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" rows={3} value={form.notes} onChange={set} className={errors.notes ? 'invalid' : ''} />
        {errors.notes && <small className="error">{errors.notes}</small>}
      </label>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
        <button className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

function Input({ label, error, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} className={error ? 'invalid' : ''} />
      {error && <small className="error">{error}</small>}
    </label>
  );
}
