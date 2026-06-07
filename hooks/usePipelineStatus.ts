import { useState } from "react";

export type PipelineStatus = "idle" | "running" | "success" | "error";

export function usePipelineStatus() {
  const [status, setStatus] = useState<PipelineStatus>("idle");
  const [activePipeline, setActivePipeline] = useState<string | null>(null);

  const startPipeline = (name: string) => {
    setActivePipeline(name);
    setStatus("running");
  };

  const completePipeline = () => {
    setStatus("success");
    setTimeout(() => {
      setStatus("idle");
      setActivePipeline(null);
    }, 2000);
  };

  const failPipeline = () => {
    setStatus("error");
    setTimeout(() => {
      setStatus("idle");
      setActivePipeline(null);
    }, 3000);
  };

  return {
    status,
    activePipeline,
    startPipeline,
    completePipeline,
    failPipeline,
    isRunning: status === "running",
  };
}
