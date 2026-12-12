// Avatar feature (client): the "Edit avatar" panel, and live updates of other people's looks.
//   AvatarHud        pick a name and body colour, save with PUT /api/avatar
//   NameTags         a name tag over every avatar
//   avatar:update    someone in our Room (maybe us) changed their look: update core's looks
//                    store, which the names list, the avatars and the name tags read
import { AvatarServerMessage } from "@aurahouse/protocol";
import type { ClientFeature } from "../../core/feature";
import { setLooks } from "../../core/looks";
import { AvatarHud } from "./AvatarHud";
import { NameTags } from "./NameTags";

export const avatar: ClientFeature = {
  name: "avatar",
  SceneLayer: NameTags,
  HudLayer: AvatarHud,

  // Gets every realtime message whose type starts with "avatar:".
  onMessage(raw) {
    const parsed = AvatarServerMessage.safeParse(raw);
    if (!parsed.success) {
      console.warn("[avatar] unexpected message:", raw);
      return;
    }
    const msg = parsed.data;
    switch (msg.type) {
      case "avatar:update":
        setLooks({ [msg.memberId]: { displayName: msg.displayName, appearance: msg.appearance } });
        break;
    }
  },
};
