import {
  CBadge,
  CModal,
  CModalBody,
  CModalHeader,
  CModalTitle,
} from "@coreui/react";
import React, { useState } from "react";
import axios from "axios";

const weatherEmoji = (item) => {
  const desc = (item?.description || "").toLowerCase();
  if (item?.is_rain || desc.includes("rain") || desc.includes("drizzle"))
    return "🌧️";
  if (desc.includes("thunder")) return "⛈️";
  if (desc.includes("snow")) return "❄️";
  if (desc.includes("fog") || desc.includes("mist") || desc.includes("haze"))
    return "🌫️";
  if ((item?.cloudiness ?? 0) > 60 || desc.includes("cloud")) return "☁️";
  if (desc.includes("clear") || desc.includes("sun")) return "☀️";
  return "🌤️";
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

  const cell = {
    padding: "4px 8px",
    fontSize: 13,
    color: "#e2e8f0",
    borderLeft: "1px solid rgba(255,255,255,0.12)",
  };

  return (
    <>
      <button
        type="button"
        onClick={openForecast}
        style={{
          width: "100%",
          height: "100%",
          textAlign: "left",
          cursor: "pointer",
          color: "#e2e8f0",
          background: "#101936",
          border: "1px solid #2a3a60",
          borderRadius: 10,
          padding: 10,
        }}
      >
        {siteDetailsError ? (
          <CBadge color="warning">{siteDetailsError}</CBadge>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "72px minmax(0, 1fr) auto",
                gap: 8,
                alignItems: "stretch",
              }}
            >
              <div
                style={{
                  border: "1px solid #2a3a60",
                  borderRadius: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 64,
                  background: "#0d152c",
                }}
              >
                {logo ? (
                  <img
                    src={logo}
                    alt=""
                    style={{ maxWidth: "80%", maxHeight: 48, objectFit: "contain" }}
                  />
                ) : (
                  <span style={{ fontSize: 11, opacity: 0.6 }}>Logo</span>
                )}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gridTemplateRows: "1fr 1fr",
                  border: "1px solid #2a3a60",
                  borderRadius: 6,
                  overflow: "hidden",
                }}
              >
                <div style={{ ...cell, borderLeft: "none", borderBottom: "1px solid #2a3a60" }}>
                  Humidity {fmt(weatherData.humidity, "%")}
                </div>
                <div style={{ ...cell, borderBottom: "1px solid #2a3a60" }}>
                  Cloudiness {fmt(weatherData.cloudiness, "%")}
                </div>
                <div style={{ ...cell, borderLeft: "none" }}>
                  Wind {fmt(weatherData.wind_speed, " m/s")}
                </div>
                <div style={cell}>Temp {fmt(weatherData.temperature, "°C")}</div>
              </div>
              <div
                style={{
                  border: "1px solid #2a3a60",
                  borderRadius: 6,
                  padding: "8px 12px",
                  minWidth: 140,
                  textAlign: "right",
                }}
              >
                <div style={{ fontWeight: 700, textTransform: "capitalize" }}>
                  {weatherData.description || "—"}
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>{istDate(weatherData.time)}</div>
                <div style={{ fontSize: 13 }}>{hourLabel(weatherData.time)}</div>
              </div>
            </div>
            <div
              style={{
                marginTop: 8,
                paddingTop: 6,
                borderTop: "1px solid #2a3a60",
                fontSize: 14,
                fontWeight: 600,
              }}
            >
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
