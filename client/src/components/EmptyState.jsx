import { Plus } from "lucide-react";
import { Link } from "react-router-dom";

export default function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Plus size={23} aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">No APIs saved yet</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        Add an endpoint to start checking its status, response fields, and baseline.
      </p>
      <Link
        to="/checks/new"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
      >
        <Plus size={17} aria-hidden="true" />
        Add your first API
      </Link>
    </div>
  );
}
