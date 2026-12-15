import React, { useEffect, useReducer } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import {
  CAlert,
  CBadge,
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from "@coreui/react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import LoadingSpinner from "../../../components/LoadingSpinner";
import Robot from "../../robot-position/Robot";
import CleaningStatusCard from "../../robot-position/CleaningStatusCard";
import { getCleaningPercentage } from "../../robot-position/helpers";

const reducer = (state, action) => {
  switch (action.type) {
    case "REQUEST":
      return { ...state, loading: true, error: "" };
    case "SUCCESS":
      return { ...state, loading: false, data: action.payload };
    case "FAIL":
      return { ...state, loading: false, error: action.payload };
    default:
      return state;
  }
};

const fmt = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      })
    : "—";

const fmtSeconds = (seconds) => {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n <= 0) return "—";
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  return `${h}h ${m}m ${s}s`;
};

const METRICS = [
  ["forward_cleaning_time", "Forward cleaning time (s)"],
  ["reverse_cleaning_time", "Reverse cleaning time (s)"],
  ["total_cleaning_time", "Total cleaning time (s)"],
  ["battery_before_cleaning", "Battery before (%)"],
  ["battery_at_reverse_station", "Battery at reverse station (%)"],
  ["battery_after_cleaning", "Battery after (%)"],
  ["temperature_before_cleaning", "Temperature before"],
  ["temperature_at_reverse_station", "Temperature at reverse station"],
  ["temperature_after_cleaning", "Temperature after"],
  ["cycle_average_brush_current", "Avg brush current"],
  ["cycle_average_wheel_current", "Avg wheel current"],
  ["cycle_max_brush_current", "Max brush current"],
  ["cycle_max_wheel_current", "Max wheel current"],
  ["cycle_count", "Cycle count"],
];

const RobotDayCleaning = () => {
  const { site_id, date, robot_no } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const userInfo = useSelector((state) => state.userInfo);
  const [{ loading, error, data }, dispatch] = useReducer(reducer, {
    loading: true,
    error: "",
    data: null,
  });

  useEffect(() => {
    const load = async () => {
      try {
        dispatch({ type: "REQUEST" });
        const res = await axios.post(
          "/api/v1/robot-tracking/robot-day",
          {
            site_id,
            date,
            robot_no: decodeURIComponent(robot_no),
            log_id: searchParams.get("log") || undefined,
          },
          { withCredentials: true },
        );
        dispatch({ type: "SUCCESS", payload: res.data.data });
      } catch (err) {
        dispatch({
          type: "FAIL",
          payload: err.response?.data?.message || err.message,
        });
      }
    };
    load();
  }, [site_id, date, robot_no, searchParams]);

  const tracking = data?.tracking;
  const cleaning = tracking?.cleaning;
  const started = Boolean(data?.started && tracking);
  const lastPoint = tracking?.track_details?.length
    ? tracking.track_details[tracking.track_details.length - 1].point
    : 0;
  const percentage = started
    ? getCleaningPercentage(lastPoint, tracking).percentage
    : null;
  const battery = data?.battery || [];
  const windowStart = data?.cleaning_window?.start
    ? new Date(data.cleaning_window.start).getTime()
    : null;
  const windowFinish = data?.cleaning_window?.finish
    ? new Date(data.cleaning_window.finish).getTime()
    : null;

  return (
    <div className="p-2">
      <CButton color="secondary" size="sm" className="mb-3" onClick={() => navigate(-1)}>
        Back
      </CButton>

      <h5>
        {decodeURIComponent(robot_no)}{" "}
        <CBadge color="warning">{site_id}</CBadge>{" "}
        <small className="text-medium-emphasis">{date}</small>
        {data?.finished_early && (
          <CBadge color="warning" className="ms-2">
            Finished early
          </CBadge>
        )}
      </h5>

      {loading ? (
        <LoadingSpinner />
      ) : error ? (
        <CAlert color="danger">{error}</CAlert>
      ) : (
        <>
          <CCard className="mb-3">
            <CCardHeader>Timer commands and user commands</CCardHeader>
            <CCardBody>
              <CRow>
                <CCol md={6}>
                  <h6>Timer command logs</h6>
                  <CTable small bordered responsive>
                    <CTableHead>
                      <CTableRow>
                        <CTableHeaderCell>Time</CTableHeaderCell>
                        <CTableHeaderCell>Command</CTableHeaderCell>
                        <CTableHeaderCell>Sent</CTableHeaderCell>
                        <CTableHeaderCell>By</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {data.timer_commands?.length ? (
                        data.timer_commands.map((row) => (
                          <CTableRow key={row._id}>
                            <CTableDataCell>{fmt(row.createdAt)}</CTableDataCell>
                            <CTableDataCell>{row.command || "—"}</CTableDataCell>
                            <CTableDataCell>{row.is_sent ? "Yes" : "No"}</CTableDataCell>
                            <CTableDataCell>{row.sent_by || "—"}</CTableDataCell>
                          </CTableRow>
                        ))
                      ) : (
                        <CTableRow>
                          <CTableDataCell colSpan={4}>No timer commands this day.</CTableDataCell>
                        </CTableRow>
                      )}
                    </CTableBody>
                  </CTable>
                </CCol>
                <CCol md={6}>
                  <h6>User command logs (robot notifications)</h6>
                  <CTable small bordered responsive>
                    <CTableHead>
                      <CTableRow>
                        <CTableHeaderCell>Time</CTableHeaderCell>
                        <CTableHeaderCell>Command</CTableHeaderCell>
                        <CTableHeaderCell>User</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {data.user_commands?.length ? (
                        data.user_commands.map((row) => (
                          <CTableRow key={row._id}>
                            <CTableDataCell>{fmt(row.createdAt)}</CTableDataCell>
                            <CTableDataCell>{row.command || "—"}</CTableDataCell>
                            <CTableDataCell>
                              {row.last_activity?.name || row.last_activity?.email || "—"}
                            </CTableDataCell>
                          </CTableRow>
                        ))
                      ) : (
                        <CTableRow>
                          <CTableDataCell colSpan={3}>No user commands this day.</CTableDataCell>
                        </CTableRow>
                      )}
                    </CTableBody>
                  </CTable>
                </CCol>
              </CRow>
            </CCardBody>
          </CCard>

          {started ? (
            <>
              <CCard className="mb-3">
                <CCardHeader>Solar row and cleaning status</CCardHeader>
                <CCardBody>
                  <p className="mb-2">
                    <strong>Progress:</strong> {percentage}% &nbsp;|&nbsp;
                    <strong>Start:</strong> {fmt(cleaning.startAt)} &nbsp;|&nbsp;
                    <strong>Reverse station (point 30):</strong>{" "}
                    {fmt(data.reverse_station_at)} &nbsp;|&nbsp;
                    <strong>Finish:</strong> {fmt(cleaning.finishAt)}
                  </p>
                  <p className="mb-2">
                    <strong>Actual:</strong> {fmtSeconds(data.actual_cleaning_seconds)}{" "}
                    &nbsp;|&nbsp;
                    <strong>Max cleaning time:</strong>{" "}
                    {fmtSeconds(data.max_cleaning_seconds)}
                  </p>
                  <div className="overflow-auto mb-3">
                    <Robot
                      robot={tracking}
                      handleRobotClick={() => {}}
                      deleteHandler=""
                      loadingDelete=""
                    />
                  </div>
                  <CleaningStatusCard robot={tracking} userInfo={userInfo} />
                </CCardBody>
              </CCard>

              <CCard className="mb-3">
                <CCardHeader>Cleaning metrics</CCardHeader>
                <CCardBody>
                  <CTable small bordered>
                    <CTableBody>
                      {METRICS.map(([key, label]) => (
                        <CTableRow key={key}>
                          <CTableHeaderCell>{label}</CTableHeaderCell>
                          <CTableDataCell>
                            {cleaning?.[key] ?? "—"}
                          </CTableDataCell>
                          <CTableDataCell>
                            {fmt(cleaning?.[`${key}_received_at`] || cleaning?.[`${key}_recievet_at`])}
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                </CCardBody>
              </CCard>
            </>
          ) : (
            <CAlert color="info">
              This robot did not start cleaning on {date}. Cleaning row and metrics are hidden.
            </CAlert>
          )}

          <CCard className="mb-3">
            <CCardHeader>
              Battery
              {started && " (yellow band is the cleaning window)"}
            </CCardHeader>
            <CCardBody>
              {battery.length ? (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer>
                    <LineChart data={battery}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="t"
                        type="number"
                        domain={["dataMin", "dataMax"]}
                        tickFormatter={(t) =>
                          new Date(t).toLocaleTimeString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        }
                      />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip
                        labelFormatter={(t) => fmt(t)}
                        formatter={(v, _n, item) => [
                          `${v}%`,
                          item?.payload?.kind || "battery",
                        ]}
                      />
                      {windowStart && windowFinish && (
                        <ReferenceArea
                          x1={windowStart}
                          x2={windowFinish}
                          fill="#f5c542"
                          fillOpacity={0.35}
                        />
                      )}
                      <Line type="monotone" dataKey="v" stroke="#0d6efd" dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="mb-0">No battery readings for this window.</p>
              )}
              {started && (
                <p className="mt-2 mb-0">
                  Before cleaning: {cleaning.battery_before_cleaning ?? "—"}% at{" "}
                  {fmt(cleaning.battery_before_cleaning_received_at)}
                  <br />
                  After cleaning: {cleaning.battery_after_cleaning ?? "—"}% at{" "}
                  {fmt(cleaning.battery_after_cleaning_received_at)}
                </p>
              )}
            </CCardBody>
          </CCard>
        </>
      )}
    </div>
  );
};

export default RobotDayCleaning;
