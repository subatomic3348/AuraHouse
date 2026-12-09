// Registry of enabled server features. To turn a feature off, remove its line;
// the app must still run without it.
import type { ServerFeature } from "../core/feature";
import { auth } from "./auth";
import { avatar } from "./avatar";
import { chat } from "./chat";
import { debug } from "./debug";
import { movement } from "./movement";
import { presence } from "./presence";

export const features: ServerFeature[] = [debug, auth, presence, movement, avatar, chat];
