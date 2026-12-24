import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Play, Save, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import LoadingState from "../components/LoadingState.jsx";
import Notice from "../components/Notice.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { createCheck, getCheck, runCheck, updateCheck } from "../services/api.js";
import { formatDuration } from "../utils/format.js";

const fieldTypes = ["string", "number", "boolean", "object", "array", "null"];

function validateForm(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Give this check a name.";
  if (!form.url.trim()) {
    errors.url = "Enter an API URL.";
  } else {
    try {
      const url = new URL(form.url);
      if (!["http:", "https:"].includes(url.protocol)) {
        errors.url = "Use an HTTP or HTTPS URL.";
      }
    } catch {
      errors.url = "Enter a valid absolute URL, including https://.";
    }
  }
  const status = Number(form.expectedStatus);
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    errors.expectedStatus = "Use an HTTP status code from 100 to 599.";
  }
  form.requiredFields.forEach((field, index) => {
    if (
      field.path.trim() &&
      !/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(field.path.trim())
    ) {
      errors[`field-${index}`] = "Use dot-separated property names, e.g. data.user.id.";
    } else if (!field.path.trim()) {
      errors[`field-${index}`] = "Enter a JSON field path or remove this row.";
    }
  });
  return errors;
}

function initialForm() {
  return { name: "", url: "", expectedStatus: "200", requiredFields: [] };
}

export default function ApiTester() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    getCheck(id)
      .then((check) => {
        if (!active) return;
        setForm({
          name: check.name || "",
          url: check.url || "",
          expectedStatus: String(check.expectedStatus ?? 200),
          requiredFields: (check.requiredFields || []).map((field) => ({ ...field })),
        });
        const latest = check.results?.[check.results.length - 1];
        if (latest) setResult(latest);
      })
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [editing, id]);

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: "" }));
  }

  function updateRequiredField(index, key, value) {
    setForm((current) => ({
      ...current,
      requiredFields: current.requiredFields.map((field, fieldIndex) =>
        fieldIndex === index ? { ...field, [key]: value } : field,
      ),
    }));
    setFieldErrors((current) => ({ ...current, [`field-${index}`]: "" }));
  }

  function addRequiredField() {
    setForm((current) => ({
      ...current,
      requiredFields: [...current.requiredFields, { path: "", type: "string" }],
    }));
  }

  function removeRequiredField(index) {
    setForm((current) => ({
      ...current,
      requiredFields: current.requiredFields.filter((_, fieldIndex) => fieldIndex !== index),
    }));
  }

  function getPayload() {
    const errors = validateForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return null;
    return {
      name: form.name.trim(),
      url: form.url.trim(),
      expectedStatus: Number(form.expectedStatus),
      requiredFields: form.requiredFields.map((field) => ({
        path: field.path.trim(),
        type: field.type,
      })),
    };
  }

  async function persist(payload) {
    return editing ? updateCheck(id, payload) : createCheck(payload);
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    const payload = getPayload();
    if (!payload) return;
    setSaving(true);
    try {
      const check = await persist(payload);
      navigate(`/checks/${check._id}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRun() {
    setError("");
    const payload = getPayload();
    if (!payload) return;
    setRunning(true);
    try {
      const check = await persist(payload);
      setResult(await runCheck(check._id));
      if (!editing) {
        navigate(`/checks/${check._id}`, { state: { justCreated: true } });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRunning(false);
    }
  }

  if (loading) return <LoadingState label="Loading API configuration..." />;

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div>
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-700">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to dashboard
        </Link>
        <p className="mt-6 text-sm font-semibold text-indigo-600">Configuration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          {editing ? "Edit API check" : "Add an API"}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Configure the endpoint and define what a healthy response looks like.
        </p>
      </div>

      {error && <Notice>{error}</Notice>}

      <form onSubmit={handleSave} className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6">
            <h2 className="font-semibold text-slate-900">API configuration</h2>
            <p className="mt-1 text-sm text-slate-500">APIWatch sends a GET request when you run a check.</p>
          </div>

          <div className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">API name</span>
              <input
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="e.g. Public user profile"
                maxLength={100}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
              {fieldErrors.name && <span className="mt-1.5 block text-xs text-rose-600">{fieldErrors.name}</span>}
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Endpoint URL</span>
              <input
                value={form.url}
                onChange={(event) => updateField("url", event.target.value)}
                placeholder="https://api.example.com/v1/users/1"
                inputMode="url"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
              {fieldErrors.url && <span className="mt-1.5 block text-xs text-rose-600">{fieldErrors.url}</span>}
            </label>

            <label className="block max-w-xs">
              <span className="mb-2 block text-sm font-medium text-slate-700">Expected HTTP status</span>
              <input
                type="number"
                min="100"
                max="599"
                value={form.expectedStatus}
                onChange={(event) => updateField("expectedStatus", event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
              {fieldErrors.expectedStatus && <span className="mt-1.5 block text-xs text-rose-600">{fieldErrors.expectedStatus}</span>}
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-slate-900">Required JSON fields</h2>
              <p className="mt-1 text-sm text-slate-500">Optionally validate fields in the response body.</p>
            </div>
            <button
              type="button"
              onClick={addRequiredField}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus size={16} aria-hidden="true" />
              Add field
            </button>
          </div>

          {form.requiredFields.length === 0 ? (
            <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">
              No field rules configured. Add a field to validate the JSON response.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {form.requiredFields.map((field, index) => (
                <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_180px_42px] sm:items-start">
                  <label>
                    <span className="sr-only">JSON field path</span>
                    <input
                      value={field.path}
                      onChange={(event) => updateRequiredField(index, "path", event.target.value)}
                      placeholder="e.g. data.user.id"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                    />
                    {fieldErrors[`field-${index}`] && (
                      <span className="mt-1 block text-xs text-rose-600">{fieldErrors[`field-${index}`]}</span>
                    )}
                  </label>
                  <label>
                    <span className="sr-only">Expected field type</span>
                    <select
                      value={field.type}
                      onChange={(event) => updateRequiredField(index, "type", event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                    >
                      {fieldTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeRequiredField(index)}
                    className="grid h-10 w-full place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:w-10"
                    aria-label={`Remove required field ${index + 1}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
          <Link to="/" className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </Link>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleRun}
              disabled={running || saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
            >
              <Play size={16} aria-hidden="true" />
              {running ? "Running test..." : "Run test"}
            </button>
            <button
              type="submit"
              disabled={saving || running}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save size={16} aria-hidden="true" />
              {saving ? "Saving..." : "Save configuration"}
            </button>
          </div>
        </div>
      </form>

      {result && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Latest test result</h2>
              <p className="mt-1 text-sm text-slate-500">Response received from the configured endpoint.</p>
            </div>
            <StatusBadge result={result} />
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">HTTP status</p>
              <p className="mt-1 font-semibold text-slate-900">{result.status ?? "No response"}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Response time</p>
              <p className="mt-1 font-semibold text-slate-900">{formatDuration(result.durationMs)}</p>
            </div>
          </div>
          {result.explanation && <div className="mt-4"><Notice>{result.explanation}</Notice></div>}
          {result.errors?.length > 0 && (
            <ul className="mt-4 list-inside list-disc space-y-1 text-sm text-rose-700">
              {result.errors.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          )}
          {result.responseReceived && (
            <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-6 text-emerald-200">
              {JSON.stringify(result.responseBody, null, 2)}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}
