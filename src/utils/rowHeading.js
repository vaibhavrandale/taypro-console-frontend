/** Same virtual-row fraction as robot tracking: 0 at the dock, 1 at reverse. */
export function pointToSegmentPct(point) {
  const p = Number(point) || 0;
  if (p >= 20 && p <= 29) return (p - 19) / 10;
  if (p === 30) return 1;
  if (p >= 31 && p <= 40) return Math.max(0, (40 - p) / 10);
  return 0;
}

/** Clockwise degrees from north, from one [lat, lng] to the next. */
export function bearingDeg(from, to) {
  const φ1 = (from[0] * Math.PI) / 180;
  const φ2 = (to[0] * Math.PI) / 180;
  const Δλ = ((to[1] - from[1]) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/** Travel bearing along the row. Return points (31–40) face back toward the dock. */
export function rowHeadingDeg(dock, center, reverse, trackPoint) {
  const pts = [dock, center, reverse].filter(
    (p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]),
  );
  if (pts.length < 2) return 0;

  const p = Number(trackPoint) || 0;
  const returning = p >= 31 && p <= 40;
  const pct = pointToSegmentPct(trackPoint);

  let from;
  let to;
  if (pts.length === 2) {
    from = pts[0];
    to = pts[1];
  } else if (pct > 0.5) {
    from = pts[1];
    to = pts[2];
  } else {
    from = pts[0];
    to = pts[1];
  }

  const heading = bearingDeg(from, to);
  return returning ? heading + 180 : heading;
}

/** Outbound bearing of the current segment. The body stays on this axis, like the tracking sprite. */
export function rowAxisDeg(dock, center, reverse, trackPoint) {
  const p = Number(trackPoint) || 0;
  const returning = p >= 31 && p <= 40;
  const sample = returning ? 60 - p : trackPoint;
  return rowHeadingDeg(dock, center, reverse, sample);
}

export function selfCheckRowHeading() {
  const dock = [18, 73];
  const reverse = [18, 73.01];
  const forward = rowHeadingDeg(dock, null, reverse, 24);
  const back = rowHeadingDeg(dock, null, reverse, 35);
  if (Math.abs(forward - 90) > 2) throw new Error(`forward ${forward}`);
  const backNorm = ((back % 360) + 360) % 360;
  if (Math.abs(backNorm - 270) > 2) throw new Error(`return ${backNorm}`);
  if (rowHeadingDeg(dock, null, null, 24) !== 0) throw new Error("no row");
  const body = rowAxisDeg(dock, null, reverse, 35) - 90;
  if (Math.abs(body) > 2) throw new Error(`body ${body}`);
}
