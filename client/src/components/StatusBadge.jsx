import { CheckCircle2, CircleHelp, XCircle } from "lucide-react";

const styles = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  failure: "bg-rose-50 text-rose-700 ring-rose-200",
  neutral: "bg-slate-100 text-slate-600 ring-slate-200",
};

export default function StatusBadge({ result, compact = false }) {
  const kind = !result ? "neutral" : result.passed ? "success" : "failure";
  const Icon = !result ? CircleHelp : result.passed ? CheckCircle2 : XCircle;
  const label = !result ? "Not run" : result.passed ? "Healthy" : "Failed";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${styles[kind]}`}
    >
      <Icon size={14} aria-hidden="true" />
      {!compact && label}
      {compact && result?.status ? `HTTP ${result.status}` : ""}
    </span>
  );
}
