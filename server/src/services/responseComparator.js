function compareValues(baseline, latest, path, changes) {
  if (Object.is(baseline, latest)) {
    return;
  }

  const baselineIsArray = Array.isArray(baseline);
  const latestIsArray = Array.isArray(latest);
  const baselineIsObject = baseline !== null && typeof baseline === "object";
  const latestIsObject = latest !== null && typeof latest === "object";

  if (
    baselineIsObject &&
    latestIsObject &&
    baselineIsArray === latestIsArray
  ) {
    const keys = new Set([...Object.keys(baseline), ...Object.keys(latest)]);
    for (const key of keys) {
      const childPath = baselineIsArray ? `${path}[${key}]` : `${path}.${key}`;
      if (!(key in baseline)) {
        changes.push({ path: childPath, baseline: undefined, latest: latest[key] });
      } else if (!(key in latest)) {
        changes.push({ path: childPath, baseline: baseline[key], latest: undefined });
      } else {
        compareValues(baseline[key], latest[key], childPath, changes);
      }
    }
    return;
  }

  changes.push({ path, baseline, latest });
}

export function compareResponses(baseline, latest) {
  const changes = [];

  if (baseline.status !== latest.status) {
    changes.push({
      path: "$status",
      baseline: baseline.status,
      latest: latest.status,
    });
  }

  compareValues(baseline.responseBody, latest.responseBody, "$", changes);

  return { matches: changes.length === 0, changes };
}
