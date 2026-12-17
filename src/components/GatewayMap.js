import axios from "axios";
import { useEffect, useRef, useState, useCallback, useReducer } from "react";
import { robotMarkerIcon } from "./robotMarkerIcon";
import socket, { joinSiteRoom, leaveSiteRoom } from "./Socket";
import {
  CLEANING_COLOR,
  centerOnRow,
  cleaningPhaseLabel,
  cleaningProgress,
  cleaningTone,
  GATEWAY_LINK,
  gatewayLinkColor,
  isCleaningMove,
  positionOnRow,
} from "../utils/rowHeading";

/* ─── Leaflet lazy-loader (singleton) ──────────────────────── */
const loadLeaflet = (() => {
  let promise = null;
  return () => {
    if (promise) return promise;
    promise = new Promise((resolve, reject) => {
      if (window.L) return resolve(window.L);
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = () => resolve(window.L);
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return promise;
  };
})();

/* ─── default tokens ────────────────────────────────────────── */
const DEFAULT_T = {
  surfaceHi: "#101936",
  border: "#2a3a60",
  cyan: "#22d3ee",
  textDim: "#8899bb",
  text: "#e2e8f0",
};

/* ─── safe layer remover ────────────────────────────────────── */
function safeRemoveLayers(list) {
  list.forEach((l) => {
    try {
      if (l?.remove) l.remove();
    } catch (_) {}
  });
}

/* ─── colour palette ─────────────────────────────────────────
   Gateway:  #00ffcc (online)  |  #ff4d4d (offline)
   Robot:    green online / red offline
   Link line: semi-transparent white
──────────────────────────────────────────────────────────── */
const CLR = {
  gwOnline: "#00ffcc",
  gwOffline: "#ff4d4d",
  robotOnline: "#22c55e",
  robotOffline: "#ef4444",
  link: "rgba(255,255,255,0.35)",
};

/** R-090: reverse station, last three digits of the robot number. */
const reverseTag = (robotNo) => {
  const last = String(robotNo || "").replace(/\D/g, "").slice(-3);
  return last ? `R-${last.padStart(3, "0")}` : "R";
};

const finitePoint = (point) => {
  const lat = Number(point?.latitude);
  const lng = Number(point?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
};

const robotLatLng = (robot) => {
  const dock = finitePoint(robot.location);
  if (!isCleaningMove(robot.track_point, robot)) return dock;
  return finitePoint(robot.current) || dock;
};

function stationPinIcon(L, label, pinColor, star, bg, clickable) {
  const mark = star
    ? `<div style="color:${pinColor};font-size:16px;line-height:1;text-shadow:0 0 2px #fff,0 0 2px #fff;">★</div>`
    : `<div style="width:12px;height:12px;background:${pinColor};border:2px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 1px 2px rgba(0,0,0,.45);"></div>`;
  return L.divIcon({
    className: "",
    iconSize: [80, 36],
    iconAnchor: [40, 34],
    html: `<div style="display:flex;flex-direction:column;align-items:center;pointer-events:${clickable ? "auto" : "none"};cursor:${clickable ? "pointer" : "default"};">
      <div style="background:${bg};color:#111;font:600 11px/1.2 sans-serif;padding:1px 5px;border-radius:2px;margin-bottom:2px;white-space:nowrap;">${label}</div>
      ${mark}
    </div>`,
  });
}

function formatWhen(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function esc(value) {
  return String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function phaseColor(phase) {
  if (phase === "Stuck") return CLEANING_COLOR.failed;
  if (phase === "Finished") return CLEANING_COLOR.done;
  if (phase === "At Dock") return CLEANING_COLOR.idle;
  return CLEANING_COLOR.progress;
}

function robotPopupHtml(robot, info) {
  const phase = cleaningPhaseLabel(robot);
  const finish = robot.cleaning_finished_at
    ? formatWhen(robot.cleaning_finished_at)
    : "Not finished";
  return `<div style="font-family:monospace;font-size:12px;background:#0f172a;
          color:#e2e8f0;border:1px solid ${info.robotColor};border-radius:6px;
          padding:8px 10px;min-width:220px;line-height:1.7;">
          <strong style="color:${info.robotColor}">🤖 ${esc(info.robotNo)}</strong><br/>
          <span style="color:#8899bb">Status:</span>
          <span style="color:${info.robotColor}">${info.online ? "Online" : "Offline"}</span><br/>
          <span style="color:#8899bb">Cleaning:</span>
          <span style="color:${phaseColor(phase)}">${esc(phase)}</span><br/>
          <span style="color:#8899bb">Start:</span> ${esc(formatWhen(robot.cleaning_started_at))}<br/>
          <span style="color:#8899bb">Finish:</span> ${esc(finish)}<br/>
          <span style="color:#8899bb">Progress:</span> ${cleaningProgress(robot)}%<br/>
          <span style="color:#8899bb">Block:</span> ${esc(info.block)}<br/>
          <span style="color:#8899bb">DevEUI:</span> ${esc(robot.deveui)}<br/>
          <span style="color:#8899bb">LoRa No:</span> ${esc(robot.lora_no)}<br/>
          <span style="color:#8899bb">Last Gateway:</span>
          <span style="color:${info.gwColor}">${esc(info.gwName)}</span><br/>
          <span style="color:#8899bb">Distance From Gateway:</span>
          <span style="color:${info.robotColor}">${esc(info.distance)} km</span><br/>
          <span style="color:#8899bb">Open in map: </span>
          <a href="https://www.google.com/maps?q=${info.lat},${info.lng}" target="blank">View</a>
        </div>`;
}

const UPLINK_LINK_MS = 30000;

function dropLink(layers, entry) {
  if (!entry?.link) return;
  try {
    entry.link.remove();
  } catch (_) {}
  const index = layers.indexOf(entry.link);
  if (index >= 0) layers.splice(index, 1);
  entry.link = null;
}

/** Thin solid line. Green and red stay. Yellow is passed in only for the uplink flash. */
function paintRobotLink(L, map, layers, entry, at, color) {
  if (!color || !at || !entry?.gatewayAt || !L || !map) {
    dropLink(layers, entry);
    return;
  }
  const style = {
    color,
    weight: 1.5,
    opacity: 0.95,
    dashArray: null,
    interactive: false,
  };
  if (!entry.link) {
    entry.link = L.polyline([at, entry.gatewayAt], style).addTo(map);
    layers.push(entry.link);
  } else {
    entry.link.setLatLngs([at, entry.gatewayAt]);
    entry.link.setStyle(style);
  }
}

function markerPhase(robot) {
  if (!isCleaningMove(robot.track_point, robot)) return "idle";
  const p = Number(robot.track_point) || 0;
  return p >= 31 && p <= 39 ? "back" : "out";
}

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  // ✅ Validate
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) {
    return 0;
  }

  const toRad = (value) => {
    return (value * Math.PI) / 180;
  };

  const earthRadius = 6371; // KM

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distance = earthRadius * c;

  // ✅ Return rounded value
  return Number(distance.toFixed(2));
};

const reducer = (state, action) => {
  switch (action.type) {
    case "FETCH_ROBOTS_REQUEST":
      return { ...state, loadingRobots: true };
    case "FETCH_ROBOTS_SUCCESS":
      return { ...state, loadingRobots: false, data: action.payload };
    case "FETCH_ROBOTS_FAIL":
      return { ...state, loadingRobots: false, errorRobots: action.payload };

    default:
      return state;
  }
};

/* ══════════════════════════════════════════════════════════════
   GatewayMap
══════════════════════════════════════════════════════════════ */
export default function GatewayMap({
  gateways = [],

  site_id,
  T: tokens,
  height = 360,
  radiusKm = 1,
}) {
  const [state, dispatch] = useReducer(reducer, {
    data: [],
    loadingRobots: false,
    errorRobots: "",
  });

  const { data, loadingRobots, errorRobots } = state;

  const T = { ...DEFAULT_T, ...tokens };

  const mapRef = useRef(null);
  const leafletMap = useRef(null);
  const layers = useRef([]);
  const robotMarks = useRef(new Map());
  const pendingPoints = useRef(new Map());
  const moveFrame = useRef(0);
  const applyMoves = useRef(() => {});
  const linkTimers = useRef(new Map());
  const isMounted = useRef(true);

  const clearLinkTimers = () => {
    linkTimers.current.forEach((id) => clearTimeout(id));
    linkTimers.current.clear();
  };

  const paintGatewayLink = (entry, at, uplink) => {
    const map = leafletMap.current;
    const L = window.L;
    if (!entry || !map || !L) return;
    const robotNo = entry.robot?.robot_no;
    if (uplink && robotNo) {
      const prev = linkTimers.current.get(robotNo);
      if (prev) clearTimeout(prev);
      const token = Date.now() + UPLINK_LINK_MS;
      entry.yellowUntil = token;
      const timer = setTimeout(() => {
        linkTimers.current.delete(robotNo);
        const live = robotMarks.current.get(robotNo);
        if (!live || live.yellowUntil !== token) return;
        live.yellowUntil = 0;
        const pos = robotLatLng(live.robot);
        paintRobotLink(
          window.L,
          leafletMap.current,
          layers.current,
          live,
          pos,
          gatewayLinkColor(live.robot),
        );
      }, UPLINK_LINK_MS);
      linkTimers.current.set(robotNo, timer);
    }
    const yellow = entry.yellowUntil && Date.now() < entry.yellowUntil;
    paintRobotLink(
      L,
      map,
      layers.current,
      entry,
      at,
      yellow ? GATEWAY_LINK.yellow : gatewayLinkColor(entry.robot),
    );
  };
  const paintGatewayLinkRef = useRef(paintGatewayLink);
  paintGatewayLinkRef.current = paintGatewayLink;

  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);

  /* ── mount flag ─────────────────────────────────────────── */
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  /* ── fetch robot locations ──────────────────────────────── */
  const fetchRobots = useCallback(async () => {
    if (!site_id) return;
    try {
      dispatch({ type: "FETCH_ROBOTS_REQUEST" });
      const res = await axios.get(
        `/api/v1/robot-locations/only-locations/${site_id}`,
        {
          // headers: { Authorization: `Bearer ${authtoken}` },
          withCredentials: true,
        },
      );
      dispatch({ type: "FETCH_ROBOTS_SUCCESS", payload: res.data.data });
    } catch (e) {
      dispatch({
        type: "FETCH_ROBOTS_FAIL",
        payload: e.response?.data?.message || e.message,
      });
    }
  }, [site_id]);

  useEffect(() => {
    fetchRobots();
  }, [fetchRobots]);

  /* Move one marker per robot. A frame of points is applied together. */
  useEffect(() => {
    if (!site_id || !mapLoaded) return;
    joinSiteRoom(site_id);

    const apply = () => {
      moveFrame.current = 0;
      const map = leafletMap.current;
      const L = window.L;
      if (!map || !L || !robotMarks.current.size) return;
      const zoom = map.getZoom();
      pendingPoints.current.forEach(({ trackPoint, finished, failed, startedAt, finishedAt }, robotNo) => {
        const entry = robotMarks.current.get(robotNo);
        const point = trackPoint ?? entry?.robot.track_point;
        if (!entry?.marker) return;
        const unchanged =
          entry.robot.track_point === point &&
          entry.robot.cleaning_finished === finished &&
          entry.robot.cleaning_failed === failed;
        if (unchanged) {
          const stay = robotLatLng(entry.robot);
          if (stay) paintGatewayLinkRef.current(entry, stay, true);
          return;
        }
        const robot = {
          ...entry.robot,
          track_point: point,
          cleaning_finished: finished,
          cleaning_failed: failed,
          cleaning_started_at: startedAt || entry.robot.cleaning_started_at,
          cleaning_finished_at: finishedAt || entry.robot.cleaning_finished_at,
          current: finished
            ? null
            : positionOnRow(
                entry.robot.location,
                entry.robot.center,
                entry.robot.reversing,
                point,
              ),
        };
        entry.robot = robot;
        const at = robotLatLng(robot);
        if (!at) return;
        entry.marker.setLatLng(at);
        const phase = markerPhase(robot);
        const stuck = Boolean(robot.cleaning_failed);
        if (entry.phase !== phase || entry.stuck !== stuck) {
          entry.marker.setIcon(robotMarkerIcon(L, robot, { lat: at[0], zoom }));
          entry.phase = phase;
          entry.stuck = stuck;
        }
        const tone = cleaningTone(robot);
        paintGatewayLinkRef.current(entry, at, true);
        if (entry.tone !== tone) {
          const toneColor = CLEANING_COLOR[tone];
          entry.pins?.forEach((pin) => {
            pin.marker.setIcon(
              stationPinIcon(
                L,
                pin.label,
                pin.pinColor,
                pin.star,
                toneColor,
                pin.marker === entry.numberPin,
              ),
            );
          });
          entry.tone = tone;
        }
        if (entry.popup) {
          entry.popup = { ...entry.popup, lat: at[0], lng: at[1] };
          const html = robotPopupHtml(robot, entry.popup);
          entry.marker.setPopupContent(html);
          entry.numberPin?.setPopupContent(html);
        }
      });
      pendingPoints.current.clear();
    };

    const onUpdate = (payload) => {
      const tracking = payload?.tracking;
      const robotNo = tracking?.robot_no;
      if (!robotNo) return;
      const details = tracking.track_details;
      const last = details?.length ? details[details.length - 1] : null;
      const point = Number(last?.point ?? tracking.uplink?.data);
      const cleaning = tracking?.cleaning || {};
      const finished = cleaning.finish === true;
      const failed =
        cleaning.cleaning_cancelled === true || cleaning.battery_dead === true;
      if (!Number.isFinite(point) && !finished && !failed) return;
      pendingPoints.current.set(robotNo, {
        trackPoint: Number.isFinite(point) ? point : null,
        finished,
        failed,
        startedAt: cleaning.startAt || null,
        finishedAt: cleaning.finishAt || null,
      });
      if (moveFrame.current) return;
      moveFrame.current = requestAnimationFrame(apply);
    };

    applyMoves.current = apply;
    socket.on("robotPositionUpdate", onUpdate);
    return () => {
      leaveSiteRoom(site_id);
      socket.off("robotPositionUpdate", onUpdate);
      if (moveFrame.current) cancelAnimationFrame(moveFrame.current);
      moveFrame.current = 0;
      clearLinkTimers();
    };
  }, [site_id, mapLoaded]);

  /* ── init Leaflet map ───────────────────────────────────── */
  useEffect(() => {
    loadLeaflet()
      .then((L) => {
        if (!isMounted.current || !mapRef.current || leafletMap.current) return;

        const first = gateways.find(
          (g) => g.gateway_lattitude && g.gateway_longitude,
        );
        const center = first
          ? [
              parseFloat(first.gateway_longitude),
              parseFloat(first.gateway_lattitude),
            ]
          : [20, 78];

        const map = L.map(mapRef.current, {
          center,
          zoom: 13,
          zoomControl: true,
          attributionControl: false,
        });

        L.tileLayer("https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}", {
          maxZoom: 21,
        }).addTo(map);

        leafletMap.current = map;
        if (isMounted.current) setMapLoaded(true);
      })
      .catch(() => {
        if (isMounted.current) setMapError("Failed to load map library.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── draw all layers (gateways + robots + links) ─────────── */
  useEffect(() => {
    if (!leafletMap.current || !mapLoaded || !isMounted.current) return;

    const L = window.L;
    const map = leafletMap.current;
    clearLinkTimers();

    safeRemoveLayers(layers.current);
    layers.current = [];

    const bounds = [];

    /* ── build a lookup: lns_server_id → gateway coords ─── */
    const gwById = {}; // gateway_id_in_lns_server → { lat, lng, name, isOnline }
    const gwCoords = {}; // same key → [lat, lng] for polyline drawing

    /* ═══ GATEWAYS ═══════════════════════════════════════════ */
    gateways.forEach((gw) => {
      if (!isMounted.current || !leafletMap.current) return;

      const lat = parseFloat(gw.gateway_longitude); // field names are swapped in API
      const lng = parseFloat(gw.gateway_lattitude);
      if (isNaN(lat) || isNaN(lng)) return;

      const isOnline = gw.gateway_status;
      const color = isOnline ? CLR.gwOnline : CLR.gwOffline;
      const name = gw.gateway_name?.trim() || "Gateway";
      const lnsId = gw.gateway_id_in_lns_server;
      const totalRobots = gw.robot_count;
      const last_uplink = gw.last_uplink
        ? new Date(gw.last_uplink).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
        : "—";

      if (lnsId) {
        gwById[lnsId] = { lat, lng, name, isOnline };
        gwCoords[lnsId] = [lat, lng];
      }

      /* pulsing dot marker */
      const iconHtml = `
        <div style="position:relative;width:28px;height:28px;">
          <div style="position:absolute;inset:0;border-radius:50%;
            background:${color};opacity:.3;animation:gwPulse 2s ease-out infinite;"></div>
          <div style="position:absolute;top:50%;left:50%;
            transform:translate(-50%,-50%);
            width:14px;height:14px;border-radius:50%;
            background:${color};border:2px solid #f6f6f6;
            box-shadow:0 0 10px ${color},0 0 20px ${color};"></div>
        </div>`;

      const icon = L.divIcon({
        html: iconHtml,
        className: "",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -16],
      });

      const marker = L.marker([lat, lng], { icon }).addTo(map);

      // <span style="color:#8899bb">Lat:</span> ${lat.toFixed(5)}<br/>
      // <span style="color:#8899bb">Lng:</span> ${lng.toFixed(5)}<br/>
      marker.bindPopup(
        `<div style="font-family:monospace;font-size:12px;background:#0f172a;
          color:#e2e8f0;border:1px solid ${color};border-radius:6px;
          padding:8px 10px;min-width:170px;line-height:1.7;">
          <strong style="color:${color}">📡 ${name}</strong><br/>
          <span style="color:#8899bb">LNS ID:</span> ${lnsId ?? "—"}<br/>
          <span style="color:#8899bb">Connected Robots:</span> ${totalRobots}<br/>
          <span style="color:#8899bb">Status:</span>
          <span style="color:${color}">${isOnline ? "Online" : "Offline"}</span><br/>
           <span style="color:#8899bb">Open in map: </span>
           <span ><a href="https://www.google.com/maps?q=${lat},${lng}" target="blank">View</a> </span><br/>
           <span style="color:#8899bb">Last Uplink At:</span>
          <span style="color:${color}">${last_uplink}</span>
        </div>`,
        { closeButton: false, className: "gw-popup" },
      );

      //   marker.bindTooltip(name, {
      //     permanent: true,
      //     direction: "top",
      //     offset: [0, -16],
      //     className: "gw-label",
      //   });

      /* radius circle */
      const circle = L.circle([lat, lng], {
        radius: radiusKm * 1000,
        color,
        weight: 2.5,
        opacity: 1,
        fillColor: color,
        fillOpacity: 0.08,
        dashArray: "8 6",
      }).addTo(map);

      layers.current.push(marker, circle);
      bounds.push([lat, lng]);
    });

    /* ═══ ROBOTS ════════════════════════════════════════════ */
    // ✅ NEW — flat object shape from updated API
    robotMarks.current = new Map();
    data.forEach((robot) => {
      // ← no destructuring
      if (!isMounted.current || !leafletMap.current) return;
      if (!robot) return;

      const placed = robotLatLng(robot);
      if (!placed) return;
      const [lat, lng] = placed;
      const toneColor = CLEANING_COLOR[cleaningTone(robot)];
      const robotNo = robot.robot_no?.trim() || "Robot";
      const robotNoLabel = robotNo.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      const block = robot.block || "—";
      const lastGw = robot.last_gateway ?? null; // field absent in new API
      const matchedGw = lastGw ? gwById[lastGw] : null;
      const gwName = matchedGw?.name ?? lastGw ?? "Unknown";
      const gwColor = matchedGw
        ? matchedGw.isOnline
          ? CLR.gwOnline
          : CLR.gwOffline
        : "#888";
      const isRobotOnline = Number(robot.lora_state) === 1;
      const robotColor = isRobotOnline ? CLR.robotOnline : CLR.robotOffline;
      const pins = [];
      let numberPin = null;
      [
        [robot.location, robotColor, robotNoLabel, false, true],
        [centerOnRow(robot.location, robot.center, robot.reversing), "#e11d48", "Centre", false, false],
        [robot.reversing, "#2563eb", reverseTag(robotNo), true, false],
      ].forEach(([point, color, label, star, clickable]) => {
        const at = finitePoint(point);
        if (!at) return;
        const pin = L.marker(at, {
          interactive: Boolean(clickable),
          keyboard: Boolean(clickable),
          icon: stationPinIcon(L, label, color, star, toneColor, clickable),
        }).addTo(map);
        layers.current.push(pin);
        pins.push({ marker: pin, label, pinColor: color, star });
        if (clickable) numberPin = pin;
        bounds.push(at);
      });
      const robotIcon = robotMarkerIcon(L, robot, { lat, zoom: map.getZoom() });

      const robotMarker = L.marker([lat, lng], { icon: robotIcon }).addTo(map);
      const distance = calculateDistance(
        lat,
        lng,
        gwById[lastGw]?.lat,
        gwById[lastGw]?.lng,
      );
      const popup = {
        robotNo,
        block,
        gwName,
        gwColor,
        robotColor,
        online: isRobotOnline,
        distance,
        lat,
        lng,
      };
      const popupHtml = robotPopupHtml(robot, popup);
      const popupOptions = { closeButton: false, className: "gw-popup" };
      robotMarker.bindPopup(popupHtml, popupOptions);
      numberPin?.bindPopup(popupHtml, popupOptions);

      //   robotMarker.bindTooltip(robotNo, {
      //     permanent: true,
      //     direction: "top",
      //     offset: [0, -14],
      //     className: "robot-label",
      //   });

      layers.current.push(robotMarker);
      bounds.push([lat, lng]);
      const gatewayAt = matchedGw && gwCoords[lastGw] ? gwCoords[lastGw] : null;
      robotMarks.current.set(robot.robot_no, {
        marker: robotMarker,
        robot,
        lat,
        link: null,
        gatewayAt,
        pins,
        tone: cleaningTone(robot),
        phase: markerPhase(robot),
        stuck: Boolean(robot.cleaning_failed),
        popup,
        numberPin,
      });
      paintGatewayLinkRef.current(robotMarks.current.get(robot.robot_no), [lat, lng], false);
    });

    const fitRobotSize = () => {
      const zoom = map.getZoom();
      robotMarks.current.forEach(({ marker, robot, lat }) => {
        marker.setIcon(robotMarkerIcon(L, robot, { lat, zoom }));
      });
    };
    map.on("zoomend", fitRobotSize);
    if (pendingPoints.current.size) applyMoves.current();

    if (!isMounted.current) return () => map.off("zoomend", fitRobotSize);

    if (bounds.length > 1) map.fitBounds(bounds, { padding: [52, 52] });
    else if (bounds.length === 1) map.setView(bounds[0], 14);
    return () => map.off("zoomend", fitRobotSize);
  }, [gateways, data, mapLoaded, radiusKm]);

  /* ── teardown ───────────────────────────────────────────── */
  useEffect(() => {
    return () => {
      safeRemoveLayers(layers.current);
      layers.current = [];
      clearLinkTimers();
      const m = leafletMap.current;
      leafletMap.current = null;
      setTimeout(() => {
        try {
          if (m) m.remove();
        } catch (_) {}
      }, 0);
    };
  }, []);

  /* ══ render ═════════════════════════════════════════════ */
  return (
    <>
      <style>{`
        @keyframes gwPulse {
          0%   { transform:scale(1);   opacity:.3; }
          70%  { transform:scale(2.6); opacity:0;  }
          100% { transform:scale(1);   opacity:0;  }
        }
        @keyframes robot-gear-spin-cw { to { transform: rotate(360deg); } }
        @keyframes robot-gear-spin-ccw { to { transform: rotate(-360deg); } }
        .taypro-robot-icon { background: transparent; border: none; }
        @keyframes spin { to { transform:rotate(360deg); } }

        .gw-label {
          background:rgba(15,23,42,.88) !important;
          border:1px solid rgba(0,255,204,.3) !important;
          border-radius:4px !important;
          color:#e2e8f0 !important;
          font-family:monospace !important;
          font-size:11px !important;
          padding:2px 6px !important;
          white-space:nowrap !important;
          box-shadow:none !important;
        }
        .robot-label {
          background:rgba(15,23,42,.88) !important;
          border:1px solid rgba(250,204,21,.35) !important;
          border-radius:4px !important;
          color:#facc15 !important;
          font-family:monospace !important;
          font-size:11px !important;
          padding:2px 6px !important;
          white-space:nowrap !important;
          box-shadow:none !important;
        }
        .gw-label::before,
        .robot-label::before { display:none !important; }
        .gw-popup .leaflet-popup-content-wrapper {
          background:transparent !important;
          box-shadow:none !important;
          padding:0 !important;
        }
        .gw-popup .leaflet-popup-tip { display:none !important; }
        .leaflet-container { background:#0d1829; }
      `}</style>

      <div style={{ position: "relative", height, overflow: "hidden" }}>
        {/* map loading overlay */}
        {!mapLoaded && !mapError && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: T.surfaceHi,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              zIndex: 2,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                border: `2px solid ${T.border}`,
                borderTop: `2px solid ${T.cyan}`,
                animation: "spin 1s linear infinite",
              }}
            />
            <span style={{ fontSize: 12, color: T.textDim }}>Loading map…</span>
          </div>
        )}

        {/* map error */}
        {mapError && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: T.surfaceHi,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 2,
            }}
          >
            <span style={{ fontSize: 13, color: CLR.gwOffline }}>
              {mapError}
            </span>
          </div>
        )}

        {/* map canvas */}
        <div
          ref={mapRef}
          style={{ width: "100%", height: "100%", zIndex: 1 }}
        />

        {/* vignette */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "linear-gradient(to bottom,rgba(16,25,54,.28) 0%,transparent 18%,transparent 80%,rgba(16,25,54,.38) 100%)",
            zIndex: 3,
          }}
        />

        {/* robot fetch error badge */}
        {errorRobots && mapLoaded && (
          <div
            style={{
              position: "absolute",
              top: 10,
              left: 50,
              background: "rgba(255,77,77,.15)",
              border: "1px solid #ff4d4d",
              borderRadius: 4,
              padding: "3px 8px",
              zIndex: 5,
              fontSize: 11,
              color: "#ff4d4d",
              fontFamily: "monospace",
            }}
          >
            ⚠ {errorRobots}
          </div>
        )}

        {/* legend */}
        {mapLoaded && (
          <div
            style={{
              position: "absolute",
              bottom: 12,
              right: 12,
              background: "rgba(10,18,40,.88)",
              border: `1px solid ${T.border}`,
              borderRadius: 6,
              padding: "7px 11px",
              zIndex: 4,
              display: "flex",
              flexDirection: "column",
              gap: 5,
              minWidth: 130,
            }}
          >
            {[
              { color: CLR.gwOnline, shape: "circle", label: "GW Online" },
              { color: CLR.gwOffline, shape: "circle", label: "GW Offline" },
              { color: CLR.robotOnline, shape: "diamond", label: "Robot Online" },
              { color: CLR.robotOffline, shape: "diamond", label: "Robot Offline" },
            ].map(({ color, shape, label }) => (
              <div
                key={label}
                style={{ display: "flex", alignItems: "center", gap: 7 }}
              >
                {shape === "circle" ? (
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: color,
                      boxShadow: `0 0 4px ${color}`,
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 1,
                      background: color,
                      transform: "rotate(45deg)",
                      boxShadow: `0 0 4px ${color}`,
                      flexShrink: 0,
                    }}
                  />
                )}
                <span
                  style={{
                    fontSize: 11,
                    color: T.textDim,
                    fontFamily: "monospace",
                  }}
                >
                  {label}
                </span>
              </div>
            ))}
            {/* <div
              style={{
                marginTop: 2,
                borderTop: `1px solid ${T.border}`,
                paddingTop: 4,
                fontSize: 11,
                color: T.textDim,
                fontFamily: "monospace",
              }}
            >
              ◯ {radiusKm} km radius
            </div> */}
            <div
              style={{
                fontSize: 11,
                color: T.textDim,
                fontFamily: "monospace",
              }}
            >
              ╌╌ GW link line
            </div>
          </div>
        )}
      </div>
    </>
  );
}
