// Chat feature (client): a chat box at the bottom-left (ChatHud), speech bubbles over the
// speakers' heads (ChatBubbles), and the messages from the server.
//   chat:message   someone in our Room said something (maybe us): add it to the log and
//                  show it in a bubble over their avatar
//   chat:rejected  the server refused our line (too fast): show a notice
import { ChatServerMessage } from "@aurahouse/protocol";
import type { ClientFeature } from "../../core/feature";
import { ChatBubbles } from "./ChatBubbles";
import { ChatHud } from "./ChatHud";
import { addMessage, showBubble, showNotice } from "./store";

export const chat: ClientFeature = {
  name: "chat",
  SceneLayer: ChatBubbles,
  HudLayer: ChatHud,

  // Gets every realtime message whose type starts with "chat:".
  onMessage(raw) {
    const parsed = ChatServerMessage.safeParse(raw);
    if (!parsed.success) {
      console.warn("[chat] unexpected message:", raw);
      return;
    }
    const msg = parsed.data;
    switch (msg.type) {
      case "chat:message":
        addMessage(msg);
        showBubble(msg.memberId, msg.text);
        break;
      case "chat:rejected":
        // Round up, so "0.3 s left" says 1 s, not 0 s.
        showNotice(`Slow down: you can send again in ${Math.ceil(msg.retryInMs / 1000)} s.`);
        break;
    }
  },
};
