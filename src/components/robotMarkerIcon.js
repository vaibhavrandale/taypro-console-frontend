import robotImg from "../assets/images/robot.png";
import { rowAxisDeg } from "../utils/rowHeading";

/** Same upright robot as the tracking row, with an arrow on the side it is cleaning toward. */
export function robotMarkerIcon(L, robot, { selected = false } = {}) {
  const dock = pair(robot.location);
  const center = pair(robot.center);
  const reverse = pair(robot.reversing);
  const body = rowAxisDeg(dock, center, reverse, robot.track_point) - 90;
  const returning = isReturning(robot.track_point);
  const width = selected ? 132 : 112;
  const height = selected ? 168 : 148;
  const imgW = selected ? 96 : 84;
  const imgH = selected ? 148 : 132;
  const imgLeft = (width - imgW) / 2;
  const imgTop = (height - imgH) / 2;
  const arrow = returning
    ? `left:0;border-top:12px solid transparent;border-bottom:12px solid transparent;border-right:16px solid #22c55e;`
    : `right:0;border-top:12px solid transparent;border-bottom:12px solid transparent;border-left:16px solid #22c55e;`;
  const html = `<div style="width:${width}px;height:${height}px;transform:rotate(${body}deg);transform-origin:50% 50%;position:relative;">
    <img src="${robotImg}" alt="" width="${imgW}" height="${imgH}" draggable="false"
      style="position:absolute;left:${imgLeft}px;top:${imgTop}px;object-fit:contain;filter:drop-shadow(0 2px 3px rgba(0,0,0,.8));pointer-events:none;" />
    <div style="position:absolute;top:50%;transform:translateY(-50%);width:0;height:0;${arrow}filter:drop-shadow(0 0 1px #052e16);"></div>
  </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [width, height],
    iconAnchor: [width / 2, height / 2],
    popupAnchor: [0, -height / 2],
  });
}

function isReturning(trackPoint) {
  const p = Number(trackPoint) || 0;
  return p >= 31 && p <= 40;
}

function pair(point) {
  const lat = Number(point?.latitude);
  const lng = Number(point?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}
