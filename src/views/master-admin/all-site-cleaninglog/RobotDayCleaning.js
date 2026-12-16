import React, { useEffect, useReducer } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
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
import { getCleaningPercentage, percentageWithEarlyFinish } from "../../robot-position/helpers";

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
  const s = Math.floor(n % 60);
  const pad = (value) => String(value).padStart(2, "0");
  return `${h}:${pad(m)}:${pad(s)}`;
};

const METRICS = [
  ["forward_cleaning_time", "Forward cleaning time"],
  ["reverse_cleaning_time", "Reverse cleaning time"],
  ["total_cleaning_time", "Total cleaning time"],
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
    ? percentageWithEarlyFinish(
        getCleaningPercentage(lastPoint, tracking).percentage,
        data,
      )
    : null;
  const battery = data?.battery || [];
  const windowStart = data?.cleaning_window?.start
    ? new Date(data.cleaning_window.start).getTime()
    : null;
  const windowFinish = data?.cleaning_window?.finish
    ? new Date(data.cleaning_window.finish).getTime()
    : null;

  const updateId = tracking?._id || searchParams.get("log");
  const canUpdate =
    userInfo?.role === "Master Admin" &&
    userInfo?.email === "vishwajeet.u@taypro.in" &&
    Boolean(updateId);

  const status = !started
    ? "Not started"
    : cleaning?.finish
      ? "Completed"
      : cleaning?.battery_dead
        ? "Battery dead"
        : cleaning?.cleaning_cancelled
          ? "Cancelled"
          : "In progress";

  const Stat = ({ label, value, hint }) => (
    <CCol md={3} sm={6} className="mb-3">
      <CCard className="h-100 border-0 shadow-sm">
        <CCardBody className="py-3">
          <div className="text-medium-emphasis small">{label}</div>
          <div className="fs-5 fw-semibold">{value}</div>
          {hint ? <div className="small text-medium-emphasis mt-1">{hint}</div> : null}
        </CCardBody>
      </CCard>
    </CCol>
  );

  return (
    <div className="p-3">
      <CButton color="secondary" variant="outline" size="sm" className="mb-3" onClick={() => navigate(-1)}>
        Back to log
      </CButton>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <h4 className="mb-0">{decodeURIComponent(robot_no)}</h4>
          <CBadge color="dark">{site_id}</CBadge>
          {data?.robot?.block ? <CBadge color="info">{data.robot.block}</CBadge> : null}
          <CBadge color="secondary">{date}</CBadge>
          <CBadge color={status === "Completed" ? "success" : status === "Not started" ? "secondary" : "warning"}>
            {status}
          </CBadge>
          {data?.finished_early ? <CBadge color="warning">Finished early</CBadge> : null}
        </div>
        {canUpdate ? (
          <Link
            to={`/master-admin/robots-tracker/update/${updateId}`}
            className="btn btn-sm btn-primary"
          >
            Update
          </Link>
        ) : null}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : error ? (
        <CAlert color="danger">{error}</CAlert>
      ) : (
        <>
          <CRow>
            <Stat
              label="This cleaning (metric)"
              value={fmtSeconds(data.actual_cleaning_seconds)}
              hint="total_cleaning_time on this tracking log"
            />
            <Stat
              label="Max successful cleaning"
              value={fmtSeconds(data.max_cleaning_seconds)}
              hint={
                data.successful_finish_count
                  ? `Longest of ${data.successful_finish_count} finished runs in robot tracking`
                  : "No successful finish with a metric time yet"
              }
            />
            <Stat
              label="Start to finish"
              value={started ? fmtSeconds(data.wall_cleaning_seconds) : "—"}
              hint="From start uplink to finish uplink"
            />
            <Stat
              label="Cleaning percentage"
              value={started ? `${percentage}%` : "—"}
              hint={started ? `Row ${tracking.row_length || "—"} m` : "Cleaning did not start"}
            />
            <Stat label="Started at" value={started ? fmt(cleaning.startAt) : "—"} />
            <Stat
              label="Reverse station (point 30)"
              value={started ? fmt(data.reverse_station_at) : "—"}
            />
            <Stat label="Finished at" value={started ? fmt(cleaning.finishAt) : "—"} />
            <Stat
              label="Battery before / after"
              value={
                started
                  ? `${cleaning.battery_before_cleaning ?? "—"}% → ${cleaning.battery_after_cleaning ?? "—"}%`
                  : "—"
              }
            />
          </CRow>

          {data.finished_early ? (
            <CAlert color="warning">
              This finish is {fmtSeconds(data.actual_cleaning_seconds)}. That robot&apos;s
              longest successful cleaning in robot tracking is{" "}
              {fmtSeconds(data.max_cleaning_seconds)}.
            </CAlert>
          ) : null}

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
                  <CRow>
                    {METRICS.map(([key, label]) => {
                      const raw = cleaning?.[key];
                      const isTime = key.endsWith("_cleaning_time");
                      const received =
                        cleaning?.[`${key}_received_at`] ||
                        cleaning?.[`${key}_recievet_at`];
                      return (
                        <CCol md={4} sm={6} key={key} className="mb-3">
                          <div className="text-medium-emphasis small">{label}</div>
                          <div className="fw-semibold">
                            {raw == null || raw === ""
                              ? "—"
                              : isTime
                                ? fmtSeconds(raw)
                                : raw}
                          </div>
                          <div className="small text-medium-emphasis">{fmt(received)}</div>
                        </CCol>
                      );
                    })}
                  </CRow>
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
