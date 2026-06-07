/**
 * RocketRide client.
 * @rocketride/sdk is not published on npm yet — this local shim runs
 * pipeline logic defined in /rocketride/pipelines.json.
 */

import { runMomentIngestionPipeline } from "@/lib/pipelines/moment-ingestion";
import { runRecommendationPipeline } from "@/lib/pipelines/recommendation";

export interface PipelineRunResult<T = unknown> {
  output: T;
  metadata?: Record<string, unknown>;
}

class PipelineRunner {
  constructor(private readonly pipelineId: string) {}

  async run(input: Record<string, unknown>): Promise<PipelineRunResult> {
    switch (this.pipelineId) {
      case "moment_ingestion_pipeline":
        return runMomentIngestionPipeline(
          input as unknown as Parameters<typeof runMomentIngestionPipeline>[0]
        );
      case "recommendation_pipeline":
        return runRecommendationPipeline(input.user_id as string);
      default:
        throw new Error(`Unknown pipeline: ${this.pipelineId}`);
    }
  }
}

class RocketRideClient {
  pipeline(id: string) {
    return new PipelineRunner(id);
  }
}

export const rr = new RocketRideClient();
