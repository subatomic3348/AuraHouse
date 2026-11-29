// Registry of enabled client features. To turn a feature off, remove its line;
// the app must still run without it.
import type { ClientFeature } from "../core/feature";
import { debug } from "./debug";

export const features: ClientFeature[] = [debug];
