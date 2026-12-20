import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { buildImportPreview } from "@/lib/services/ingestion/import-request";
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

const CSV = [
  "name,email,student_id,course",
  "Maria Santos,maria@example.com,S-1,CCIS",
  "Pedro Garcia,pedro@example.com,,CCIS",
  ",noname@example.com,S-3,CCIS",
  "Maria S. Santos,maria.updated@example.com,S-1,CCIS",
].join("\n");

describeWithDatabase("buildImportPreview for a spreadsheet", () => {
  test("turns away rows without a student ID or name and says which row", async () => {
    const { parse } = await buildImportPreview({ mode: "csv", content: CSV });

    expect(parse.errors.map((error) => ({ row: error.row, field: error.field }))).toEqual([
      { row: 3, field: "studentId" },
      { row: 4, field: "name" },
    ]);
    expect(parse.records.map((record) => record.studentId)).toEqual(["S-1", "S-1"]);
  });

  test("finds a student who is already on file by student ID", async () => {
    const db = getTestDatabase();
    await db.attendee.create({
      data: {
        displayEmail: "maria@example.com",
        normalizedEmail: "maria@example.com",
        name: "Maria Santos",
        studentId: "S-1",
      },
    });

    const { preview } = await buildImportPreview({
      mode: "csv",
      content: "name,email,student_id\nMaria Santos,maria@example.com,S-1\nLeo Cruz,leo@example.com,S-9",
    });

    expect(preview.newAttendees.map((record) => record.studentId)).toEqual(["S-9"]);
    expect(preview.conflicts).toHaveLength(0);
  });
});
