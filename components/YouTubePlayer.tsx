"use client";

import { useEffect, useRef, useCallback } from "react";

interface YouTubePlayerProps {
  videoId: string;
  isPlaying: boolean;
  className?: string;
  title?: string;
}

function sendCommand(iframe: HTMLIFrameElement, func: "playVideo" | "pauseVideo") {
  iframe.contentWindow?.postMessage(
    JSON.stringify({ event: "command", func, args: "" }),
    "*"
  );
}

export default function YouTubePlayer({
  videoId,
  isPlaying,
  className,
  title,
}: YouTubePlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const onLoad = useCallback(() => {
    readyRef.current = true;
    const iframe = iframeRef.current;
    if (iframe && isPlaying) {
      setTimeout(() => sendCommand(iframe, "playVideo"), 400);
    }
  }, [isPlaying]);

  useEffect(() => {
    readyRef.current = false;
  }, [videoId]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !readyRef.current) return;
    sendCommand(iframe, isPlaying ? "playVideo" : "pauseVideo");
  }, [isPlaying]);

  return (
    <iframe
      ref={iframeRef}
      key={videoId}
      onLoad={onLoad}
      src={`https://www.youtube.com/embed/${videoId}?enablejsapi=1&rel=0&modestbranding=1&origin=${encodeURIComponent(origin)}`}
      title={title ?? "YouTube player"}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className={className}
    />
  );
}
