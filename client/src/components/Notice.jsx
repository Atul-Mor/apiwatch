import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const variants = {
  error: {
    className: "border-rose-200 bg-rose-50 text-rose-800",
    Icon: AlertCircle,
  },
  success: {
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    Icon: CheckCircle2,
  },
  info: {
    className: "border-indigo-200 bg-indigo-50 text-indigo-800",
    Icon: Info,
  },
};

export default function Notice({ children, variant = "error" }) {
  if (!children) return null;
  const { className, Icon } = variants[variant] || variants.error;

  return (
    <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${className}`} role="alert">
      <Icon className="mt-0.5 shrink-0" size={17} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
