// Avatar feature (server): lets a user change how they look, and tells everyone who can see
// them.
//   PUT /api/avatar  { displayName, appearance }
//     1. logged in?             no -> 401
//     2. body valid (Zod)?      no -> 400 with the list of problems
//     3. save it in Postgres (name on User, appearance on Avatar, in one transaction)
//     4. for each of the user's live connections: update conn.user (so people who join
//        later get the new look from presence) and send avatar:update to its Room
//     5. answer the look as saved
// Saving goes over HTTP (it must survive a restart); the live update goes over /rt.
import type { FastifyReply } from "fastify";
import type { z } from "zod";
import { UpdateAvatarBody, type AvatarError, type AvatarLooks, type AvatarUpdated } from "@aurahouse/protocol";
import type { ServerFeature } from "../../core/feature";
import { Prisma } from "../../generated/prisma/client";

const NOT_LOGGED_IN: AvatarError = { error: "not logged in" };

// Answer 400 with a short list of what was wrong, e.g. ["displayName: must not be empty"].
function badRequest(reply: FastifyReply, error: z.ZodError) {
  const issues = error.issues.map((i) => `${i.path.join(".") || "(body)"}: ${i.message}`);
  return reply.code(400).send({ error: "invalid request", issues } satisfies AvatarError);
}

export const avatar: ServerFeature = {
  name: "avatar",

  http(app, { db, sessions, rooms }) {
    // "/" inside the /api/avatar prefix, so this is PUT /api/avatar.
    app.put("/", async (request, reply) => {
      const userId = await sessions.getUserId(request);
      if (!userId) return reply.code(401).send(NOT_LOGGED_IN);

      const body = UpdateAvatarBody.safeParse(request.body);
      if (!body.success) return badRequest(reply, body.error);
      const { displayName, appearance } = body.data;

      // One nested write = one transaction: the name and the appearance change together or
      // not at all. `upsert` creates the Avatar row if this user somehow has none.
      try {
        await db.user.update({
          where: { id: userId },
          data: {
            displayName,
            avatar: { upsert: { create: { appearance }, update: { appearance } } },
          },
        });
      } catch (err) {
        // P2025 = no such row: a valid token for a user that no longer exists.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
          sessions.clearSessionCookie(reply);
          return reply.code(401).send(NOT_LOGGED_IN);
        }
        throw err;
      }

      // Saved. Now the live part: everyone in the same Room sees the change, the sender too
      // (its own member list updates the same way as everyone else's).
      for (const conn of rooms.membersOfUser(userId)) {
        conn.user.displayName = displayName;
        conn.user.appearance = appearance;
        const msg: AvatarUpdated = { type: "avatar:update", memberId: conn.id, displayName, appearance };
        rooms.roomOf(conn)?.broadcast(msg);
      }
      request.log.info("avatar: look changed");

      return { displayName, appearance } satisfies AvatarLooks;
    });
  },
};
