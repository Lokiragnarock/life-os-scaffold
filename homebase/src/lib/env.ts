/** An env var counts as set only when it is non-empty; deployments blank keys on purpose. */
export const enabled = (v?: string) => !!v && v.trim() !== "";
