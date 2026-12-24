import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowRight, CheckCircle2, Clock3, Plus, RefreshCw, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";
import LoadingState from "../components/LoadingState.jsx";
import Notice from "../components/Notice.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getChecks, runCheck } from "../services/api.js";
import { formatDuration, formatDate, getLatestResult } from "../utils/format.js";

function SummaryCard({ label, value, detail, Icon, tone }) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    green: "bg-emerald-50 text-emerald-600",
    red: "bg-rose-50 text-rose-600",
  };
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{detail}</p>
        </div>
        <div className={`grid h-11 w-11 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon size={20} aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const [checks, setChecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [runningId, setRunningId] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      setChecks(await getChecks());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleRun(id) {
    setRunningId(id);
    setError("");
    try {
      await runCheck(id);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRunningId("");
    }
  }

  const latestResults = checks.map(getLatestResult).filter(Boolean);
  const successful = latestResults.filter((result) => result.passed).length;
  const failed = latestResults.filter((result) => !result.passed).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-indigo-600">Workspace overview</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">API dashboard</h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor saved endpoints and inspect your latest on-demand checks.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={refresh}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
          <Link
            to="/checks/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus size={17} aria-hidden="true" />
            Add API
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          label="Total APIs"
          value={loading ? "—" : checks.length}
          detail="Saved API configurations"
          Icon={Activity}
          tone="indigo"
        />
        <SummaryCard
          label="Successful checks"
          value={loading ? "—" : successful}
          detail="Latest run passed"
          Icon={CheckCircle2}
          tone="green"
        />
        <SummaryCard
          label="Failed checks"
          value={loading ? "—" : failed}
          detail="Latest run needs attention"
          Icon={XCircle}
          tone="red"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
          <div>
            <h2 className="font-semibold text-slate-900">Saved APIs</h2>
            <p className="mt-1 text-xs text-slate-500">Latest result for each configured endpoint</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {loading ? "…" : checks.length} total
          </span>
        </div>

        <div className="px-5 py-5 sm:px-6">
          {error && <Notice>{error}</Notice>}
          {loading ? (
            <LoadingState label="Loading saved APIs..." />
          ) : error && checks.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-medium text-slate-800">Could not load API checks</p>
              <button onClick={refresh} className="mt-3 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
                Try again
              </button>
            </div>
          ) : checks.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <div className="hidden grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_130px_110px_120px] items-center gap-4 px-3 pb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 md:grid">
                <span>API</span>
                <span>Latest status</span>
                <span>Response time</span>
                <span>Last run</span>
                <span className="text-right">Action</span>
              </div>
              <div className="divide-y divide-slate-100">
                {checks.map((check) => {
                  const latest = getLatestResult(check);
                  return (
                    <article
                      key={check._id}
                      className="grid gap-3 px-3 py-4 transition hover:bg-slate-50/70 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_130px_110px_120px] md:items-center md:gap-4"
                    >
                      <Link to={`/checks/${check._id}`} className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-700">
                          {check.name}
                        </p>
                        <p className="mt-1 truncate font-mono text-xs text-slate-500">{check.url}</p>
                      </Link>
                      <div className="flex items-center justify-between md:justify-start">
                        <span className="text-xs text-slate-400 md:hidden">Status</span>
                        <StatusBadge result={latest} />
                      </div>
                      <div className="flex items-center justify-between text-sm text-slate-600 md:block">
                        <span className="text-xs text-slate-400 md:hidden">Response time</span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 size={14} className="text-slate-400" aria-hidden="true" />
                          {formatDuration(latest?.durationMs)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-500 md:block">
                        <span className="text-slate-400 md:hidden">Last run</span>
                        <span>{formatDate(latest?.runAt)}</span>
                      </div>
                      <div className="flex justify-end">
                        <button
                          onClick={() => handleRun(check._id)}
                          disabled={runningId === check._id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700 disabled:cursor-wait disabled:opacity-60"
                        >
                          {runningId === check._id ? "Running…" : "Run check"}
                          {runningId !== check._id && <ArrowRight size={14} aria-hidden="true" />}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
