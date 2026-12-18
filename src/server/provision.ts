import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { account, user } from "../db/schema";

export async function provisionUser(input: { name: string; email: string; password: string }) {
  const password = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: randomUUID(), name: input.name, email: input.email,
    }).onConflictDoNothing({ target: user.email });
    const [person] = await tx.select().from(user).where(eq(user.email, input.email)).for("update");
    const [credential] = await tx.select().from(account).where(and(
      eq(account.userId, person.id), eq(account.providerId, "credential"),
    ));
    if (!credential) {
      await tx.insert(account).values({
        id: randomUUID(), accountId: person.id, userId: person.id, providerId: "credential", password,
      });
    }
    return person;
  });
}
