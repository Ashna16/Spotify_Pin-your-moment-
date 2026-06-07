export interface PredictSpreadOptions {
  siblingIndex?: number;
  siblingCount?: number;
  trackArtist?: string;
  trackTitle?: string;
}

/** Map a pin's relative position in the source song onto a suggested track. */
export function predictLikeTimestamp(
  sourcePinSeconds: number,
  sourceDurationSeconds: number,
  targetDurationSeconds?: number,
  spread?: PredictSpreadOptions
): number {
  const targetDuration = targetDurationSeconds ?? sourceDurationSeconds ?? 210;
  if (targetDuration <= 0) return Math.max(0, Math.min(sourcePinSeconds, 180));

  const sourceDuration = sourceDurationSeconds > 0 ? sourceDurationSeconds : targetDuration;
  let ratio = sourcePinSeconds / sourceDuration;

  if (spread && (spread.siblingCount ?? 1) > 1) {
    const idx = spread.siblingIndex ?? 0;
    const count = spread.siblingCount ?? 1;
    const center = (count - 1) / 2;
    ratio += (idx - center) * 0.07;
  }

  if (spread?.trackArtist && spread?.trackTitle) {
    const hash = (spread.trackArtist + spread.trackTitle)
      .split("")
      .reduce((a, c) => a + c.charCodeAt(0), 0);
    ratio += ((hash % 7) - 3) * 0.025;
  }

  const clamped = Math.max(0.08, Math.min(0.92, ratio));
  return Math.round(clamped * targetDuration);
}

export function formatTimestamp(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function buildPredictedMomentNote(
  predictedSeconds: number,
  sourcePinSeconds: number,
  sourceTitle: string,
  emotion: string
): string {
  return `You'll feel the ${emotion} peak around ${formatTimestamp(predictedSeconds)} — echoes your pin at ${formatTimestamp(sourcePinSeconds)} in "${sourceTitle}"`;
}

/** Give each suggestion a distinct peak second when they share the same source pin. */
export function assignDistinctPredictedMoments<
  T extends {
    predicted_like_timestamp_seconds: number;
    source_timestamp_seconds: number;
    source_song_duration_seconds?: number;
    source_song_title: string;
    source_emotion: string;
    title: string;
    artist: string;
    source_moment_id: string;
    predicted_moment_note: string;
  },
>(tracks: T[]): T[] {
  const byMoment = new Map<string, T[]>();
  for (const t of tracks) {
    const list = byMoment.get(t.source_moment_id) ?? [];
    list.push(t);
    byMoment.set(t.source_moment_id, list);
  }

  return tracks.map((track) => {
    const siblings = byMoment.get(track.source_moment_id) ?? [track];
    const siblingIndex = siblings.findIndex(
      (s) => s.title === track.title && s.artist === track.artist
    );
    const duration = track.source_song_duration_seconds ?? 210;
    const predicted = predictLikeTimestamp(
      track.source_timestamp_seconds,
      duration,
      duration,
      {
        siblingIndex,
        siblingCount: siblings.length,
        trackArtist: track.artist,
        trackTitle: track.title,
      }
    );

    return {
      ...track,
      predicted_like_timestamp_seconds: predicted,
      predicted_moment_note: buildPredictedMomentNote(
        predicted,
        track.source_timestamp_seconds,
        track.source_song_title,
        track.source_emotion
      ),
    };
  });
}
