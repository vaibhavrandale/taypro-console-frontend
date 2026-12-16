import {
  CBadge,
  CModal,
  CModalBody,
  CModalHeader,
  CModalTitle,
} from "@coreui/react";
import React, { useState } from "react";
import axios from "axios";

const weatherKind = (item) => {
  const desc = (item?.description || "").toLowerCase();
  if (item?.is_rain || /rain|drizzle|thunder|snow/.test(desc)) return "Rainy";
  if ((item?.cloudiness ?? 0) > 40 || /cloud|overcast|fog|mist|haze/.test(desc))
    return "Cloudy";
  return "Sunny";
};

const isDaytime = (item) => {
  const at = new Date(item?.time || Date.now()).getTime();
  if (item?.sunrise && item?.sunset) {
    const up = new Date(item.sunrise).getTime();
    const down = new Date(item.sunset).getTime();
    if (Number.isFinite(up) && Number.isFinite(down) && down > up) {
      return at >= up && at < down;
    }
  }
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(new Date(item?.time || Date.now())),
  );
  return hour >= 6 && hour < 18;
};

const MOOD = {
  "Day-Sunny": {
    bg: "linear-gradient(135deg, #4a3410 0%, #1a2744 72%)",
    badge: "#f5c542",
    fg: "#1a1404",
  },
  "Day-Cloudy": {
    bg: "linear-gradient(135deg, #2c3a4e 0%, #152033 100%)",
    badge: "#cbd5e1",
    fg: "#0f172a",
  },
  "Day-Rainy": {
    bg: "linear-gradient(135deg, #0e3358 0%, #102033 100%)",
    badge: "#7dd3fc",
    fg: "#042033",
  },
  "Night-Sunny": {
    bg: "linear-gradient(135deg, #241848 0%, #0d1028 100%)",
    badge: "#c4b5fd",
    fg: "#1e1033",
  },
  "Night-Cloudy": {
    bg: "linear-gradient(135deg, #243044 0%, #10141c 100%)",
    badge: "#94a3b8",
    fg: "#0f172a",
  },
  "Night-Rainy": {
    bg: "linear-gradient(135deg, #0c2744 0%, #070d18 100%)",
    badge: "#60a5fa",
    fg: "#041422",
  },
};

const weatherMood = (item) => {
  const period = isDaytime(item) ? "Day" : "Night";
  const kind = weatherKind(item);
  return { period, kind, ...(MOOD[`${period}-${kind}`] || MOOD["Day-Cloudy"]) };
};

const weatherEmoji = (item) => {
  const kind = weatherKind(item);
  if (kind === "Rainy") return "🌧️";
  if (kind === "Cloudy") return "☁️";
  return isDaytime(item) ? "☀️" : "🌙";
};

const hourLabel = (time) => {
  if (!time) return "--";
  return new Date(time).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
};

const istDate = (time) => {
  if (!time) return "—";
  return new Date(time).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
};

export default function Weather({
  siteDetailsError,
  weatherData = {},
  siteName,
  logo,
  siteId,
}) {
  const [forecastOpen, setForecastOpen] = useState(false);
  const [todayWeather, setTodayWeather] = useState([]);
  const [loadingToday, setLoadingToday] = useState(false);
  const [todayError, setTodayError] = useState("");

  const openForecast = async () => {
    const id = siteId || weatherData?.site_id;
    if (!id) {
      setTodayError("Site id missing");
      setForecastOpen(true);
      return;
    }
    setForecastOpen(true);
    setLoadingToday(true);
    setTodayError("");
    try {
      const { data } = await axios.get(
        `/api/v1/weatherdata/client/${id}/today`,
        { withCredentials: true },
      );
      setTodayWeather(data.data || []);
    } catch (e) {
      setTodayWeather([]);
      setTodayError(
        e.response?.data?.message ||
          e.response?.data?.error ||
          "Failed to load weather records",
      );
    } finally {
      setLoadingToday(false);
    }
  };

  if (!weatherData) {
    return <div style={{ padding: 20, color: "#fff" }}>{siteDetailsError}</div>;
  }

  const fmt = (v, unit) =>
    v != null && v !== undefined && v !== "" ? `${v}${unit}` : "—";
  const place = [siteName || weatherData.siteName, weatherData.location]
    .filter(Boolean)
    .join(" · ");
  const todayTitle = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });

  const mood = weatherMood(weatherData);
  const readings = [
    ["Humidity", fmt(weatherData.humidity, "%")],
    ["Cloudiness", fmt(weatherData.cloudiness, "%")],
    ["Wind", fmt(weatherData.wind_speed, " m/s")],
    ["Temp", fmt(weatherData.temperature, "°C")],
  ];

  return (
    <>
      <style>{`
        .wx-row { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; gap: 10px; align-items: center; }
        .wx-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
        .wx-when { min-width: 0; text-align: right; }
        @media (max-width: 900px) {
          .wx-row { grid-template-columns: 56px minmax(0, 1fr); }
          .wx-when { grid-column: 1 / -1; text-align: center; }
        }
      `}</style>
      <button
        type="button"
        onClick={openForecast}
        style={{
          width: "100%",
          height: "100%",
          textAlign: "left",
          cursor: "pointer",
          color: "#e2e8f0",
          background: mood.bg,
          border: "none",
          borderRadius: 10,
          padding: 10,
        }}
      >
        {siteDetailsError ? (
          <CBadge color="warning">{siteDetailsError}</CBadge>
        ) : (
          <>
            <div className="wx-row">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 56,
                }}
              >
                {logo ? (
                  <img
                    src={logo}
                    alt=""
                    style={{ maxWidth: "100%", maxHeight: 48, objectFit: "contain" }}
                  />
                ) : (
                  <span style={{ fontSize: 11, opacity: 0.6 }}>Logo</span>
                )}
              </div>
              <div className="wx-metrics">
                {readings.map(([label, value]) => (
                  <div key={label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>{label}</div>
                    <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>{value}</div>
                  </div>
                ))}
              </div>
              <div className="wx-when">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: mood.badge,
                    color: mood.fg,
                    borderRadius: 999,
                    padding: "5px 12px",
                    fontWeight: 700,
                    fontSize: 13,
                    lineHeight: 1.2,
                  }}
                >
                  <span aria-hidden="true">{weatherEmoji(weatherData)}</span>
                  {mood.period} · {mood.kind}
                </span>
                <div style={{ fontSize: 12, marginTop: 6, opacity: 0.85 }}>
                  {istDate(weatherData.time)}
                </div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>{hourLabel(weatherData.time)}</div>
              </div>
            </div>
            <div style={{ marginTop: 8, fontSize: 14, fontWeight: 600 }}>
              {place || "Site"}
            </div>
          </>
        )}
      </button>

      <CModal
        visible={forecastOpen}
        onClose={() => setForecastOpen(false)}
        alignment="center"
        size="xl"
        scrollable
        backdrop="static"
      >
        <CModalHeader
          style={{
            background:
              "linear-gradient(160deg, #0a2a6e 0%, #1a4fa8 55%, #162847 100%)",
            color: "#fff",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <CModalTitle style={{ fontSize: 22, fontWeight: 700 }}>
            {siteName || weatherData?.siteName || siteId || "Site"} · {todayTitle}
          </CModalTitle>
        </CModalHeader>
        <CModalBody
          style={{
            background: "linear-gradient(180deg, #0d1b2e 0%, #162847 100%)",
            color: "#fff",
            padding: "24px 20px 28px",
          }}
        >
          <div
            style={{
              fontSize: 15,
              opacity: 0.75,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: 16,
              paddingLeft: 4,
              fontWeight: 600,
            }}
          >
            Weather records
          </div>

          {loadingToday ? (
            <div style={{ padding: 32, textAlign: "center", opacity: 0.8, fontSize: 16 }}>
              Loading weather records…
            </div>
          ) : todayError ? (
            <div style={{ padding: 20, color: "#ffb4b4", fontSize: 15 }}>{todayError}</div>
          ) : todayWeather.length === 0 ? (
            <div style={{ padding: 32, textAlign: "center", opacity: 0.75, fontSize: 16 }}>
              No weather records for today.
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 14,
                overflowX: "auto",
                paddingBottom: 10,
              }}
            >
              {todayWeather.map((item) => (
                <div
                  key={item._id || item.time}
                  style={{
                    minWidth: 128,
                    maxWidth: 140,
                    flex: "0 0 auto",
                    background: "rgba(255,255,255,0.10)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: 20,
                    padding: "20px 14px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{hourLabel(item.time)}</div>
                  <div style={{ fontSize: 36, lineHeight: 1 }}>{weatherEmoji(item)}</div>
                  <div style={{ fontSize: 26, fontWeight: 700 }}>{item.temperature ?? "--"}°</div>
                  <div style={{ fontSize: 13, opacity: 0.7, textAlign: "center" }}>
                    {item.description || (item.is_rain ? "Rain" : "—")}
                  </div>
                  <div style={{ fontSize: 13, opacity: 0.6 }}>💧 {item.humidity ?? "--"}%</div>
                  <div style={{ fontSize: 13, opacity: 0.6 }}>💨 {item.wind_speed ?? "--"}</div>
                </div>
              ))}
            </div>
          )}
        </CModalBody>
      </CModal>
    </>
  );
}
