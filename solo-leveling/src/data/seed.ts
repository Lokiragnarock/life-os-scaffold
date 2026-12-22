import { emptyHistory, type History } from "../system/types";

/**
 * Baseline merged under the player's own logs on every load. Empty by default.
 * Put past activities here with `seed: true` to start with a history; see demo.ts for the shape.
 */
export const SEED: History = emptyHistory({ name: "Player" });
