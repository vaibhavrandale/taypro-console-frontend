import robotImg from "../assets/images/robot.png";
import { rowHeadingDeg } from "../utils/rowHeading";

/** Tracking-row robot picture, front wheels aimed along the row. */
export function robotMarkerIcon(L, robot, { selected = false } = {}) {
  const heading = rowHeadingDeg(
    pair(robot.location),
    pair(robot.center),
    pair(robot.reversing),
    robot.track_point,
  );
  const width = selected ? 44 : 36;
  const height = selected ? 64 : 54;
  const html = `<div style="width:${width}px;height:${height}px;transform:rotate(${heading}deg);transform-origin:50% 46%;position:relative;">
    <img src="${robotImg}" alt="" width="${width}" height="${height - 8}" draggable="false"
      style="display:block;object-fit:contain;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75));pointer-events:none;" />
    <div style="position:absolute;top:0;left:50%;transform:translate(-50%,-2px);width:0;height:0;
      border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:9px solid #22c55e;
      filter:drop-shadow(0 0 1px #052e16);"></div>
  </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [width, height],
    iconAnchor: [width / 2, height / 2],
    popupAnchor: [0, -height / 2],
  });
}

function pair(point) {
  const lat = Number(point?.latitude);
  const lng = Number(point?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}
