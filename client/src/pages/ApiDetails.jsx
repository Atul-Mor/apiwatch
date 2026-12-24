import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Clock3,
  Pencil,
  Play,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import LoadingState from "../components/LoadingState.jsx";
import Notice from "../components/Notice.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { deleteCheck, getCheck, runCheck, saveBaseline } from "../services/api.js";
import {
  changeKind,
  formatDate,
  formatDuration,
  getLatestResult,
  getResponseChanges,
} from "../utils/format.js";

function JsonPanel({ title, body, status, tone = "slate" }) {
  const border = tone === "indigo" ? "border-indigo-200" : "border-slate-200";
  return (
    <section className={`overflow-hidden rounded-xl border ${border} bg-white`}>
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {status !== undefined && status !== null && (
          <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600">
            HTTP {status}
          </span>
        )}
      </div>
      <pre className="max-h-[420px] min-h-32 overflow-auto bg-slate-950 p-4 text-xs leading-6 text-emerald-200">
        {body === undefined ? "No response body saved." : JSON.stringify(body, null, 2)}
      </pre>
    </section>
  );
}

function ChangeList({ changes }) {
  if (!changes.length) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        Current response matches the saved baseline.
      </div>
    );
  }

  const kindStyles = {
    added: "bg-emerald-100 text-emerald-800",
    removed: "bg-rose-100 text-rose-800",
    changed: "bg-amber-100 text-amber-800",
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-800">Response differences</h3>
      </div>
      <div className="divide-y divide-slate-100">
        {changes.map((change, index) => {
          const kind = changeKind(change);
          return (
            <div key={`${change.path}-${index}`} className="grid gap-2 px-4 py-3 sm:grid-cols-[110px_minmax(0,1fr)]">
              <span className={`h-fit w-fit rounded-full px-2 py-1 text-[11px] font-bold uppercase ${kindStyles[kind]}`}>
                {kind}
              </span>
              <div className="min-w-0">
                <p className="break-all font-mono text-xs font-semibold text-slate-700">{change.path}</p>
                <div className="mt-1 grid gap-2 text-xs sm:grid-cols-2">
                  <p className="min-w-0 break-all text-rose-700">
                    <span className="font-semibold">Before: </span>
                    <code>{change.baseline === undefined ? "—" : JSON.stringify(change.baseline)}</code>
                  </p>
                  <p className="min-w-0 break-all text-emerald-700">
                    <span className="font-semibold">Now: </span>
                    <code>{change.latest === undefined ? "—" : JSON.stringify(change.latest)}</code>
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ApiDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [check, setCheck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      setCheck(await getCheck(id));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleRun() {
    setBusy("run");
    setError("");
    setSuccess("");
    try {
      await runCheck(id);
      await refresh();
      setSuccess("Check finished. The latest result has been updated.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function handleBaseline() {
    setBusy("baseline");
    setError("");
    setSuccess("");
    try {
      await saveBaseline(id);
      await refresh();
      setSuccess(check?.baseline ? "Baseline updated from the latest response." : "Baseline saved from the latest response.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${check.name}" and its saved test history?`)) return;
    setBusy("delete");
    setError("");
    try {
      await deleteCheck(id);
      navigate("/");
    } catch (requestError) {
      setError(requestError.message);
      setBusy("");
    }
  }

  if (loading) return <LoadingState label="Loading API details..." />;
  if (!check) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-700">
          <ArrowLeft size={16} aria-hidden="true" /> Back to dashboard
        </Link>
        <Notice>{error || "This API check could not be found."}</Notice>
      </div>
    );
  }

  const latest = getLatestResult(check);
  const baseline = check.baseline;
  const changes = getResponseChanges(baseline, latest);

  return (
    <div className="space-y-7">
      <div>
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-700">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to dashboard
        </Link>
        <div className="mt-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">{check.name}</h1>
              <StatusBadge result={latest} />
            </div>
            <p className="mt-2 break-all font-mono text-sm text-slate-500">{check.url}</p>
            <p className="mt-2 text-sm text-slate-500">
              Expected HTTP <span className="font-semibold text-slate-700">{check.expectedStatus}</span>
              <span className="mx-2 text-slate-300">·</span>
              {check.requiredFields?.length || 0} required field rules
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/checks/${id}/edit`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil size={15} aria-hidden="true" /> Edit
            </Link>
            <button
              onClick={handleDelete}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
            >
              <Trash2 size={15} aria-hidden="true" /> Delete
            </button>
            <button
              onClick={handleRun}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              <Play size={15} aria-hidden="true" /> {busy === "run" ? "Running..." : "Run test"}
            </button>
          </div>
        </div>
      </div>

      {error && <Notice>{error}</Notice>}
      {success && <Notice variant="success">{success}</Notice>}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Latest status</p>
          <div className="mt-3"><StatusBadge result={latest} /></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Response time</p>
          <p className="mt-3 flex items-center gap-2 text-xl font-bold text-slate-900">
            <Clock3 size={18} className="text-slate-400" aria-hidden="true" />
            {formatDuration(latest?.durationMs)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Last executed</p>
          <p className="mt-3 text-sm font-semibold text-slate-900">{formatDate(latest?.runAt)}</p>
        </div>
      </section>

      {latest && !latest.passed && (
        <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">What needs attention</h2>
          {latest.explanation && <p className="mt-2 text-sm leading-6 text-rose-800">{latest.explanation}</p>}
          {latest.errors?.length > 0 && (
            <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-rose-700">
              {latest.errors.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          )}
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Response comparison</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">Baseline & latest response</h2>
            <p className="mt-1 text-sm text-slate-500">
              {baseline ? `Baseline saved ${formatDate(baseline.savedAt)}.` : "Save the current response as a baseline for future runs."}
            </p>
          </div>
          <button
            onClick={handleBaseline}
            disabled={!latest?.responseReceived || Boolean(busy)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {baseline ? <RefreshCw size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}
            {busy === "baseline" ? "Saving..." : baseline ? "Update baseline" : "Save baseline"}
          </button>
        </div>

        {baseline ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <JsonPanel title="Saved baseline" status={baseline.status} body={baseline.responseBody} tone="indigo" />
            <JsonPanel title="Latest response" status={latest?.status} body={latest?.responseBody} />
            {latest?.responseReceived && <div className="xl:col-span-2"><ChangeList changes={changes} /></div>}
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="flex min-h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Run a successful response, then save it as a baseline.
            </div>
            <JsonPanel title="Latest response" status={latest?.status} body={latest?.responseBody} />
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
          <h2 className="font-semibold text-slate-900">Test history</h2>
          <p className="mt-1 text-sm text-slate-500">Most recent runs, up to 10 results.</p>
        </div>
        {!check.results?.length ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            No test history yet. Run this API to record the first result.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {[...check.results].reverse().map((result, index) => (
              <article key={`${result.runAt}-${index}`} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex items-center gap-3">
                  <StatusBadge result={result} />
                  <span className="text-sm font-medium text-slate-800">
                    {result.status ? `HTTP ${result.status}` : "No HTTP response"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 text-xs text-slate-500 sm:justify-end">
                  <span>{formatDate(result.runAt)}</span>
                  <span className="w-16 text-right">{formatDuration(result.durationMs)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
