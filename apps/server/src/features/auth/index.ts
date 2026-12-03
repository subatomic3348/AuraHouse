// Auth feature: accounts and login sessions over HTTP.
//   POST /api/auth/register  create an account (+ default avatar) and log in
//   POST /api/auth/login     log in with email + password
//   POST /api/auth/logout    log out (delete the session cookie)
//   GET  /api/auth/me        who is logged in?
// The session cookie itself is handled by core/auth.ts (ctx.sessions).
// Never log passwords, password hashes or tokens.
import bcrypt from "bcryptjs";
import type { FastifyReply } from "fastify";
import type { z } from "zod";
import {
  AvatarAppearance,
  defaultAppearance,
  LoginBody,
  RegisterBody,
  type AuthError,
  type MeResponse,
} from "@aurahouse/protocol";
import type { ServerFeature } from "../../core/feature";
import { Prisma } from "../../generated/prisma/client";

// Same message for "no such email" and "wrong password", so an attacker can't use the
// login form to find out which emails have accounts.
const BAD_LOGIN: AuthError = { error: "invalid email or password" };
const NOT_LOGGED_IN: AuthError = { error: "not logged in" };

// Shape of a user row loaded together with its avatar (what toMe() needs).
type UserWithAvatar = {
  id: string;
  email: string;
  displayName: string;
  avatar: { appearance: unknown } | null;
};

// Turn a database row into the public answer. Note: passwordHash is never included.
function toMe(user: UserWithAvatar): MeResponse {
  return {
    user: { id: user.id, email: user.email, displayName: user.displayName },
    // The column is free-form JSON; parse it so a bad row fails loudly here instead of
    // reaching the client. A user without an avatar row gets a fresh default.
    avatar: { appearance: user.avatar ? AvatarAppearance.parse(user.avatar.appearance) : defaultAppearance() },
  };
}

// Answer 400 with a short list of what was wrong, e.g. ["password: must be at least 8 characters"].
function badRequest(reply: FastifyReply, error: z.ZodError) {
  const issues = error.issues.map((i) => `${i.path.join(".") || "(body)"}: ${i.message}`);
  return reply.code(400).send({ error: "invalid request", issues } satisfies AuthError);
}

export const auth: ServerFeature = {
  name: "auth",

  async http(app, { config, db, sessions }) {
    // When a login uses an unknown email we still run one bcrypt comparison against this
    // throwaway hash, so "unknown email" takes as long as "wrong password".
    const dummyHash = await bcrypt.hash("not-a-real-password", config.BCRYPT_ROUNDS);

    app.post("/register", async (request, reply) => {
      const body = RegisterBody.safeParse(request.body);
      if (!body.success) return badRequest(reply, body.error);
      const { email, password, displayName } = body.data;

      // bcrypt adds a random salt and is slow on purpose, which makes guessing expensive.
      const passwordHash = await bcrypt.hash(password, config.BCRYPT_ROUNDS);
      try {
        // The nested `create` makes the user and their avatar in one transaction:
        // either both rows exist afterwards, or neither.
        const user = await db.user.create({
          data: { email, passwordHash, displayName, avatar: { create: { appearance: defaultAppearance() } } },
          include: { avatar: true },
        });
        await sessions.setSessionCookie(reply, user.id);
        return reply.code(201).send(toMe(user));
      } catch (err) {
        // P2002 = unique constraint failed: this email is already registered.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          return reply.code(409).send({ error: "email already registered" } satisfies AuthError);
        }
        throw err; // anything else is a real error: Fastify logs it and answers 500
      }
    });

    app.post("/login", async (request, reply) => {
      const body = LoginBody.safeParse(request.body);
      if (!body.success) return badRequest(reply, body.error);
      const { email, password } = body.data;

      const user = await db.user.findUnique({ where: { email }, include: { avatar: true } });
      const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
      if (!user || !ok) return reply.code(401).send(BAD_LOGIN);

      await sessions.setSessionCookie(reply, user.id);
      return toMe(user);
    });

    app.post("/logout", async (_request, reply) => {
      sessions.clearSessionCookie(reply);
      return reply.code(204).send();
    });

    app.get("/me", async (request, reply) => {
      const userId = await sessions.getUserId(request);
      if (!userId) return reply.code(401).send(NOT_LOGGED_IN);

      // A valid token for a user that no longer exists counts as logged out.
      const user = await db.user.findUnique({ where: { id: userId }, include: { avatar: true } });
      if (!user) {
        sessions.clearSessionCookie(reply);
        return reply.code(401).send(NOT_LOGGED_IN);
      }
      return toMe(user);
    });
  },
};
