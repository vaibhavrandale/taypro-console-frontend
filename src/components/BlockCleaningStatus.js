const T = {
  card: "#1a2344",
  border: "rgba(148, 163, 184, 0.18)",
  gold: "#e8c547",
  goldText: "#1a1404",
  teal: "#3ee0c5",
  yellow: "#f0c43a",
  red: "#fb7185",
  gray: "#8b93a7",
  text: "#f4f7fb",
  muted: "#9aa6bd",
  pendingBg: "#3a4468",
  greenPill: "#3ee0b0",
  offline: "#f43f5e",
};

function stateOf(block) {
  const progress = Number(block.progress) || 0;
  const notStarted = Number(block.notStarted) || 0;
  const failed = Number(block.failed) || 0;
  const completed = Number(block.completed) || 0;
  const total = Number(block.total) || 0;
  if (progress > 0) return "progress";
  if (notStarted > 0) return "pending";
  if (failed > 0 && completed < total) return "failed";
  return "done";
}

function Legend({ color, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: 2,
          background: color,
          flexShrink: 0,
        }}
      />
      <span style={{ fontSize: 12, color: T.muted, whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ marginLeft: "auto", fontSize: 13, fontWeight: 700, color: T.text }}>
        {value}
      </span>
    </div>
  );
}

function BlockCard({ block }) {
  const total = Number(block.total) || 0;
  const completed = Number(block.completed) || 0;
  const progress = Number(block.progress) || 0;
  const failed = Number(block.failed) || 0;
  const notStarted = Number(block.notStarted) || 0;
  const online = Number(block.online) || 0;
  const offline = Number(block.offline) || 0;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const state = stateOf(block);
  const running = state === "progress";
  const segments = [
    { n: completed, color: T.teal },
    { n: progress, color: T.yellow },
    { n: failed, color: T.red },
    { n: notStarted, color: T.gray },
  ].filter((part) => part.n > 0);

  return (
    <div
      style={{
        background: T.card,
        border: `1.5px solid ${running ? T.gold : T.border}`,
        borderRadius: 16,
        padding: "14px 16px 12px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        minWidth: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: T.text }}>{block.block}</div>
        {state === "progress" ? (
          <span style={pill(T.yellow, T.goldText)}>In progress</span>
        ) : state === "pending" ? (
          <span style={pill(T.pendingBg, T.text)}>{notStarted} pending</span>
        ) : state === "failed" ? (
          <span style={pill(T.offline, "#fff")}>Failed</span>
        ) : (
          <span style={pill(T.greenPill, "#06281f")}>Completed</span>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 32, fontWeight: 700, color: T.text, lineHeight: 1 }}>{completed}</span>
          <span style={{ fontSize: 13, color: T.muted }}>/ {total} cleaned</span>
        </div>
        <span style={{ fontSize: 14, color: T.muted }}>{pct}%</span>
      </div>

      <div
        style={{
          display: "flex",
          height: 6,
          borderRadius: 99,
          overflow: "hidden",
          background: "#243056",
        }}
      >
        {segments.map((part) => (
          <div
            key={part.color}
            style={{ flex: part.n, background: part.color, minWidth: 4 }}
          />
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "6px 16px",
        }}
      >
        <Legend color={T.teal} label="Completed" value={completed} />
        <Legend color={T.yellow} label="In progress" value={progress} />
        <Legend color={T.red} label="Failed" value={failed} />
        <Legend color={T.gray} label="Not started" value={notStarted} />
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 12, color: T.muted }}>
          {online} of {total} robots online
        </span>
        {offline > 0 ? (
          <span style={pill(T.offline, "#fff")}>{offline} offline</span>
        ) : (
          <span style={{ fontSize: 12, fontWeight: 700, color: T.greenPill }}>All online</span>
        )}
      </div>
    </div>
  );
}

function pill(background, color) {
  return {
    background,
    color,
    fontSize: 12,
    fontWeight: 700,
    borderRadius: 999,
    padding: "4px 10px",
    whiteSpace: "nowrap",
    lineHeight: 1.2,
  };
}

export default function BlockCleaningStatus({ blocks = [], loading = false, onRefresh }) {
  const count = blocks.length;

  return (
    <section
      style={{
        marginBottom: 13,
        background: "#12182e",
        border: `1px solid ${T.border}`,
        borderRadius: 16,
        padding: "14px 14px 16px",
      }}
    >
      <style>{`@keyframes blockRefreshSpin { to { transform: rotate(-360deg); } }`}</style>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
          gap: 12,
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 700, color: T.text }}>Blockwise cleaning</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontSize: 12, color: T.muted }}>
            {loading && count === 0 ? "Loading…" : `${count} block${count === 1 ? "" : "s"}`}
          </div>
          <button
            type="button"
            aria-label="Refresh"
            title="Refresh"
            disabled={!onRefresh || loading}
            onClick={() => onRefresh?.()}
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              border: `1px solid ${T.border}`,
              background: T.card,
              color: T.text,
              display: "grid",
              placeItems: "center",
              padding: 0,
              cursor: onRefresh && !loading ? "pointer" : "default",
              opacity: onRefresh ? 1 : 0.45,
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              style={loading ? { animation: "blockRefreshSpin 0.8s linear infinite" } : undefined}
            >
              <path
                d="M21 12a9 9 0 1 1-2.64-6.36"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M21 3v6h-6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
      {loading && count === 0 ? (
        <div style={{ height: 168, borderRadius: 16, background: T.card }} />
      ) : count === 0 ? (
        <div style={{ fontSize: 13, color: T.muted }}>No blocks on this site.</div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: 12,
          }}
        >
          {blocks.map((block) => (
            <BlockCard key={block.block} block={block} />
          ))}
        </div>
      )}
    </section>
  );
}
