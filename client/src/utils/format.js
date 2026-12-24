export function formatDate(value) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unknown"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

export function formatDuration(value) {
  return Number.isFinite(value) ? `${Math.round(value)} ms` : "—";
}

export function getLatestResult(check) {
  return check?.results?.[check.results.length - 1] || null;
}

export function getResponseChanges(baseline, latest) {
  if (!baseline || !latest?.responseReceived) return [];
  if (latest.comparison?.matches !== null && latest.comparison?.matches !== undefined) {
    return latest.comparison.changes || [];
  }

  const changes = [];
  const visit = (before, after, path) => {
    if (Object.is(before, after)) return;
    const beforeObject = before !== null && typeof before === "object";
    const afterObject = after !== null && typeof after === "object";
    if (
      beforeObject &&
      afterObject &&
      Array.isArray(before) === Array.isArray(after)
    ) {
      const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
      keys.forEach((key) => {
        const childPath = Array.isArray(before) ? `${path}[${key}]` : `${path}.${key}`;
        if (!Object.hasOwn(before, key)) {
          changes.push({ path: childPath, baseline: undefined, latest: after[key] });
        } else if (!Object.hasOwn(after, key)) {
          changes.push({ path: childPath, baseline: before[key], latest: undefined });
        } else {
          visit(before[key], after[key], childPath);
        }
      });
      return;
    }
    changes.push({ path, baseline: before, latest: after });
  };

  if (baseline.status !== latest.status) {
    changes.push({
      path: "$status",
      baseline: baseline.status,
      latest: latest.status,
    });
  }
  visit(baseline.responseBody, latest.responseBody, "$");
  return changes;
}

export function changeKind(change) {
  if (change.baseline === undefined) return "added";
  if (change.latest === undefined) return "removed";
  return "changed";
}
