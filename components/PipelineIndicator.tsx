"use client";

interface Props {
  status: "idle" | "running" | "success" | "error";
  activePipeline: string | null;
}

export function PipelineIndicator({ status, activePipeline }: Props) {
  if (status === "idle") return null;

  const colors = {
    running: "#F59E0B",
    success: "#1DB954",
    error: "#EF4444",
  };

  const labels = {
    running: `🔴 Pipeline running — ${activePipeline}`,
    success: "✅ Pipeline complete",
    error: "❌ Pipeline error",
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        background: "#282828",
        border: `1px solid ${colors[status]}`,
        borderRadius: 20,
        padding: "6px 14px",
        fontSize: 12,
        color: colors[status],
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      {status === "running" && (
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: colors.running,
            display: "inline-block",
            animation: "pulse 1s infinite",
          }}
        />
      )}
      {labels[status]}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
