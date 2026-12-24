import { LoaderCircle } from "lucide-react";

export default function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-500">
      <LoaderCircle className="animate-spin text-indigo-600" size={20} aria-hidden="true" />
      {label}
    </div>
  );
}
