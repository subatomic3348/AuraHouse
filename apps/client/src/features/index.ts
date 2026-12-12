// Registry of enabled client features. To turn a feature off, remove its line;
// the app must still run without it.
import type { ClientFeature } from "../core/feature";
import { avatar } from "./avatar";
import { chat } from "./chat";
import { debug } from "./debug";
import { movement } from "./movement";
import { presence } from "./presence";
import { world } from "./world";

export const features: ClientFeature[] = [debug, presence, world, movement, avatar, chat];
