import robotImg from "../assets/images/robot.png";
import { bearingDeg, isCleaningMove, rowHeightPx } from "../utils/rowHeading";

/**
 * Upright tracking robot. The image is never rotated, so it stays vertical
 * from dock to reverse. While cleaning, a yellow wheel sits on the leading
 * side and spins with the direction of travel.
 */
export function robotMarkerIcon(L, robot, { lat, zoom } = {}) {
  const cleaning = isCleaningMove(robot.track_point, robot);
  const failed = Boolean(robot?.cleaning_failed);
  const returning = isReturning(robot.track_point);
  const imgH = Math.max(1, rowHeightPx(lat, zoom));
  const imgW = imgH * 0.8;
  const width = imgW;
  const height = imgH;
  const gearSize = Math.max(1, imgH * 0.42);
  const spin = returning ? "robot-gear-spin-ccw" : "robot-gear-spin-cw";
  const [gx, gy] = gearOffset(robot, returning, width, height, imgW, imgH, gearSize);
  const gearDraw = Math.max(1, gearSize * 0.72);
  const gear = cleaning
    ? `<div style="position:absolute;left:${gx}px;top:${gy}px;width:${gearSize}px;height:${gearSize}px;border-radius:50%;border:${Math.max(1, gearSize * 0.08)}px solid #ffbb3d;background:#0b1220;display:grid;place-items:center;box-sizing:border-box;">
        <div style="${failed ? "" : `animation:${spin} 1.1s linear infinite;`}display:grid;place-items:center;">
          <svg width="${gearDraw}" height="${gearDraw}" viewBox="0 0 24 24" fill="none" stroke="#ffbb3d" stroke-width="2.2" stroke-linecap="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M12 2.5v3.2M12 18.3v3.2M2.5 12h3.2M18.3 12h3.2M5.1 5.1l2.3 2.3M16.6 16.6l2.3 2.3M18.9 5.1l-2.3 2.3M7.4 16.6l-2.3 2.3"></path>
          </svg>
        </div>
      </div>`
    : "";
  const html = `<div style="width:${width}px;height:${height}px;position:relative;">
    <img src="${robotImg}" alt="" width="${imgW}" height="${imgH}" draggable="false"
      style="position:absolute;left:50%;top:50%;width:${imgW}px;height:${imgH}px;transform:translate(-50%,-50%);object-fit:contain;pointer-events:none;" />
    ${gear}
  </div>`;
  return L.divIcon({
    className: "taypro-robot-icon",
    html,
    iconSize: [width, height],
    iconAnchor: [width / 2, height / 2],
    popupAnchor: [0, -height / 2],
  });
}

function gearOffset(robot, returning, width, height, imgW, imgH, gearSize) {
  const dock = pair(robot.location);
  const reverse = pair(robot.reversing);
  let bearing = dock && reverse ? bearingDeg(dock, reverse) : 90;
  if (returning) bearing += 180;
  const rad = (bearing * Math.PI) / 180;
  const ox = Math.sin(rad);
  const oy = -Math.cos(rad);
  const reach = ((Math.abs(ox) * imgW + Math.abs(oy) * imgH) / 2) * 0.45;
  const left = clamp(width / 2 + ox * reach - gearSize / 2, 0, width - gearSize);
  const top = clamp(height / 2 + oy * reach - gearSize / 2, 0, height - gearSize);
  return [left, top];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function isReturning(trackPoint) {
  const p = Number(trackPoint) || 0;
  return p >= 31 && p <= 39;
}

function pair(point) {
  const lat = Number(point?.latitude);
  const lng = Number(point?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}
