import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { addEmailsToEvent } from "@/lib/services/roster-service";
import { getTestDatabase, hasTestDatabase } from "@/tests/setup";

const describeWithDatabase = hasTestDatabase() ? describe : describe.skip;

const originalDatabaseUrl = process.env.DATABASE_URL;

// The services read DATABASE_URL. Point it at the isolated test database for
// these tests, the same way the other integration tests do.
beforeEach(() => {
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }
});

afterEach(() => {
  if (originalDatabaseUrl === undefined) {
    delete process.env.DATABASE_URL;
  } else {
    process.env.DATABASE_URL = originalDatabaseUrl;
  }
});

async function seedEvent(status: "DRAFT" | "PUBLISHED" | "CLOSED" = "PUBLISHED") {
  const db = getTestDatabase();
  await db.admin.create({ data: { neonAuthUserId: "admin-id" } });

  const [maria, juan, removed] = await Promise.all(
    [
      { email: "maria@example.com", name: "Maria", studentId: "S-1", deletedAt: null },
      { email: "juan@example.com", name: "Juan", studentId: "S-2", deletedAt: null },
      { email: "gone@example.com", name: "Gone", studentId: "S-3", deletedAt: new Date("2026-01-01T00:00:00.000Z") },
    ].map((person) =>
      db.attendee.create({
        data: {
          displayEmail: person.email,
          normalizedEmail: person.email,
          name: person.name,
          studentId: person.studentId,
          deletedAt: person.deletedAt,
        },
      }),
    ),
  );

  const event = await db.event.create({
    data: {
      name: "Roster by email",
      details: "Details",
      startsAt: new Date("2030-01-01T09:00:00.000Z"),
      endsAt: new Date("2030-01-01T10:00:00.000Z"),
      status,
      createdById: "admin-id",
    },
  });

  return { db, event, maria, juan, removed };
}

describeWithDatabase("addEmailsToEvent", () => {
  test("adds matching people, reports the rest, and ignores removed students", async () => {
    const { db, event } = await seedEvent();

    const result = await addEmailsToEvent({
      eventId: event.id,
      emails: ["MARIA@example.com", "juan@example.com", "nobody@example.com", "gone@example.com"],
    });

    expect(result.added).toBe(2);
    expect(result.alreadyOnRoster).toBe(0);
    expect(result.notFoundEmails.sort()).toEqual(["gone@example.com", "nobody@example.com"]);
    expect(await db.eventRosterEntry.count({ where: { eventId: event.id } })).toBe(2);
  });

  test("running the same list twice does not add anyone twice", async () => {
    const { db, event } = await seedEvent();
    const emails = ["maria@example.com", "juan@example.com"];

    await addEmailsToEvent({ eventId: event.id, emails });
    const second = await addEmailsToEvent({ eventId: event.id, emails });

    expect(second.added).toBe(0);
    expect(second.alreadyOnRoster).toBe(2);
    expect(await db.eventRosterEntry.count({ where: { eventId: event.id } })).toBe(2);
  });

  test("refuses a closed event and leaves its roster alone", async () => {
    const { db, event } = await seedEvent("CLOSED");

    await expect(addEmailsToEvent({ eventId: event.id, emails: ["maria@example.com"] })).rejects.toThrow(
      "closed",
    );
    expect(await db.eventRosterEntry.count({ where: { eventId: event.id } })).toBe(0);
  });
});
