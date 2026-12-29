import { zValidator } from "@hono/zod-validator";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { CurrentUserEnv } from "../auth/current-user.ts";
import { authoredBy, deletedBy } from "../db/audit.ts";
import { createDb } from "../db/client.ts";
import { notes } from "../db/schema.ts";
import { idParam } from "../finance/validation.ts";
import { noteFor, noteHistory, noteTargetColumn, type NoteTarget } from "./note.ts";

const recordId = z.number().int().positive();
const noteTarget = z.union([
  z.object({ invoiceId: recordId }),
  z.object({ liabilityId: recordId }),
  z.object({ expenseId: recordId }),
]);

const saveNoteBody = z.object({
  target: noteTarget,
  body: z.string().trim().max(10_000),
});

export const noteRoutes = new Hono<CurrentUserEnv>()
  /** Creates, edits or (with an empty body) deletes the one note of a record. */
  .put("/", zValidator("json", saveNoteBody), async (c) => {
    const { target, body } = c.req.valid("json");
    const userId = c.get("userId");
    const db = createDb(c.env.DB);
    const { column, id } = noteTargetColumn(target as NoteTarget);
    const existing = await db
      .select({ id: notes.id, body: notes.body })
      .from(notes)
      .where(and(eq(column, id), isNull(notes.deletedAt)))
      .get();

    if (!body) {
      if (existing) await db.update(notes).set(deletedBy(userId)).where(eq(notes.id, existing.id));
    } else if (existing) {
      if (existing.body !== body) {
        await db
          .update(notes)
          .set({ body, ...authoredBy(userId) })
          .where(eq(notes.id, existing.id));
      }
    } else {
      await db.insert(notes).values({ ...target, body, ...authoredBy(userId) });
    }
    return c.json(await noteFor(db, target as NoteTarget));
  })
  .get("/:id/history", zValidator("param", idParam), async (c) => {
    const history = await noteHistory(createDb(c.env.DB), c.req.valid("param").id);
    if (history.length === 0) throw new HTTPException(404, { message: "Note not found" });
    return c.json(history);
  });
