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

/** One angle for the whole row: the robot stands across the panels from dock to reverse. */
export function rowBodyDeg(dock, reverse) {
  if (!dock || !reverse) return 0;
  return bearingDeg(dock, reverse) - 90;
}

function pairObj(point) {
  const latitude = Number(point?.latitude);
  const longitude = Number(point?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude };
}

function lerpPoint(a, b, t) {
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * t,
    longitude: a.longitude + (b.longitude - a.longitude) * t,
  };
}

/** A centre saved on the dock or the reverse pin is not a midpoint. Rows are hundreds of metres. */
function distinct(a, b) {
  const dlat = (a.latitude - b.latitude) * 111320;
  const dlng =
    (a.longitude - b.longitude) * 111320 * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(dlat, dlng) >= 15;
}

/** Centre pin to draw. Null when it was never set, or it sits on the dock or reverse. */
export function centerOnRow(dock, center, reversing) {
  const mid = pairObj(center);
  if (!mid) return null;
  const start = pairObj(dock);
  const end = pairObj(reversing);
  if (start && !distinct(mid, start)) return null;
  if (end && !distinct(mid, end)) return null;
  return mid;
}

/** Same placement as the API: dock is 0, centre is halfway, reverse is 1. */
export function positionOnRow(dock, center, reversing, point) {
  const start = pairObj(dock);
  if (!start) return null;
  const end = pairObj(reversing);
  if (!end) return start;
  const pct = Math.min(1, Math.max(0, pointToSegmentPct(point)));
  const mid = centerOnRow(dock, center, reversing);
  if (!mid) return lerpPoint(start, end, pct);
  if (pct <= 0.5) return lerpPoint(start, mid, pct / 0.5);
  return lerpPoint(mid, end, (pct - 0.5) / 0.5);
}

export function isCleaningMove(trackPoint, robot) {
  if (robot?.cleaning_finished) return false;
  const p = Number(trackPoint) || 0;
  return p >= 20 && p <= 39;
}

export const CLEANING_COLOR = {
  progress: "#f0c43a",
  done: "#3ee0b0",
  failed: "#fb7185",
  idle: "#60a5fa",
};

/** 0–100 from the last track point. A finished cycle is 100. Point 25 is 30. */
export function cleaningProgress(robot) {
  if (robot?.cleaning_finished) return 100;
  const p = Number(robot?.track_point);
  if (!Number.isFinite(p)) return 0;
  if (p >= 20 && p <= 29) return Math.round(((p - 19) / 20) * 100);
  if (p === 30) return 50;
  if (p >= 31 && p <= 39) return Math.round(((10 + (p - 30)) / 20) * 100);
  if (p === 40) return 99;
  return 0;
}

/** Forward Cleaning, Reverse Cleaning, Stuck, Finished, or At Dock. */
export function cleaningPhaseLabel(robot) {
  if (robot?.cleaning_failed) return "Stuck";
  if (robot?.cleaning_finished) return "Finished";
  const p = Number(robot?.track_point) || 0;
  if (p >= 31 && p <= 39) return "Reverse Cleaning";
  if (p >= 20 && p <= 30) return "Forward Cleaning";
  return "At Dock";
}

export const GATEWAY_LINK = {
  green: "#22c55e",
  red: "#ef4444",
  yellow: "#f0c43a",
};

/** Steady gateway line. Null while a clean is underway. Yellow is only the 30s uplink flash. */
export function gatewayLinkColor(robot) {
  const online = Number(robot?.lora_state) === 1;
  if (robot?.cleaning_failed || !online) return GATEWAY_LINK.red;
  if (robot?.cleaning_finished) return GATEWAY_LINK.green;
  const p = Number(robot?.track_point) || 0;
  if (p >= 20 && p <= 40) return null;
  return GATEWAY_LINK.green;
}

/** failed, done, progress, or idle. A failed or finished cycle is not still in progress. */
export function cleaningTone(robot) {
  if (robot?.cleaning_failed) return "failed";
  if (robot?.cleaning_finished) return "done";
  if (isCleaningMove(robot?.track_point, robot)) return "progress";
  return "idle";
}

/** Width of one panel table. The robot's long side stays this tall at every zoom. */
export const ROW_HEIGHT_M = 5;
const EARTH_MPP_Z0 = 156543.03392;

export function metersPerPixel(lat, zoom) {
  const z = Number(zoom);
  const latRad = (Number(lat) * Math.PI) / 180;
  if (!Number.isFinite(z) || !Number.isFinite(latRad)) return EARTH_MPP_Z0;
  return (EARTH_MPP_Z0 * Math.cos(latRad)) / 2 ** z;
}

export function rowHeightPx(lat, zoom) {
  const mpp = metersPerPixel(lat, zoom);
  if (!(mpp > 0)) return 1;
  return ROW_HEIGHT_M / mpp;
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
  const body = rowBodyDeg(dock, reverse);
  if (Math.abs(body) > 2) throw new Error(`body ${body}`);
  const northBody = ((rowBodyDeg(dock, [18.01, 73]) % 360) + 360) % 360;
  if (Math.abs(northBody - 270) > 2) throw new Error(`north body ${northBody}`);
  const kinked = rowAxisDeg(dock, [18.01, 73.01], reverse, 21);
  if (Math.abs(kinked - 45) > 8) throw new Error(`centre kink ${kinked}`);
  if (Math.abs(body - kinked) < 20) throw new Error("row body followed the centre kink");
  if (!isCleaningMove(24) || !isCleaningMove(30) || isCleaningMove(11) || isCleaningMove(40)) {
    throw new Error("cleaning move");
  }
  if (isCleaningMove(39, { cleaning_finished: true })) throw new Error("finished still moving");
  if (cleaningTone({ cleaning_failed: true, track_point: 24 }) !== "failed") throw new Error("tone failed wins");
  if (cleaningTone({ track_point: 24 }) !== "progress") throw new Error("tone progress");
  if (cleaningTone({ cleaning_finished: true, track_point: 39 }) !== "done") throw new Error("tone done");
  if (cleaningTone({ cleaning_failed: true }) !== "failed") throw new Error("tone failed");
  if (cleaningTone({}) !== "idle") throw new Error("tone idle");
  const px18 = rowHeightPx(0, 18);
  const px19 = rowHeightPx(0, 19);
  if (Math.abs(px19 / px18 - 2) > 0.02) throw new Error(`zoom scale ${px18} ${px19}`);
  if (px18 < 7 || px18 > 10) throw new Error(`row taller than one table at z18: ${px18}`);
  const placed = positionOnRow(
    { latitude: 18, longitude: 73 },
    { latitude: 18, longitude: 73.005 },
    { latitude: 18, longitude: 73.01 },
    24,
  );
  if (Math.abs(placed.longitude - 73.005) > 1e-6) throw new Error("place");
  const collapsed = positionOnRow(
    { latitude: 18, longitude: 73 },
    { latitude: 18, longitude: 73.01 },
    { latitude: 18, longitude: 73.01 },
    25,
  );
  if (Math.abs(collapsed.longitude - 73.006) > 1e-6) throw new Error("collapsed centre");
  if (centerOnRow(
    { latitude: 18, longitude: 73 },
    { latitude: 18, longitude: 73.01 },
    { latitude: 18, longitude: 73.01 },
  )) throw new Error("centre pin on reverse");
  if (cleaningPhaseLabel({ track_point: 25 }) !== "Forward Cleaning") throw new Error("phase forward");
  if (cleaningProgress({ track_point: 25 }) !== 30) throw new Error("progress 25");
  if (cleaningPhaseLabel({ track_point: 35 }) !== "Reverse Cleaning") throw new Error("phase reverse");
  if (cleaningProgress({ track_point: 35 }) !== 75) throw new Error("progress 35");
  if (cleaningPhaseLabel({ cleaning_failed: true, track_point: 25 }) !== "Stuck") throw new Error("phase stuck");
  if (cleaningPhaseLabel({ cleaning_finished: true, track_point: 39 }) !== "Finished") throw new Error("phase finished");
  if (cleaningProgress({ cleaning_finished: true, track_point: 39 }) !== 100) throw new Error("progress finished");
  const online = { lora_state: 1 };
  if (gatewayLinkColor({ ...online, cleaning_finished: true }) !== GATEWAY_LINK.green) {
    throw new Error("link finished");
  }
  if (gatewayLinkColor({ ...online, track_point: 0 }) !== GATEWAY_LINK.green) throw new Error("link idle");
  if (gatewayLinkColor({ ...online, track_point: 25 }) !== null) throw new Error("link moving");
  if (gatewayLinkColor({ ...online, cleaning_failed: true, track_point: 0 }) !== GATEWAY_LINK.red) {
    throw new Error("link failed");
  }
  if (gatewayLinkColor({ lora_state: 0, cleaning_finished: true }) !== GATEWAY_LINK.red) {
    throw new Error("link offline");
  }
}
