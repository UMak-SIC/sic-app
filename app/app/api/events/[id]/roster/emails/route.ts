import { requireAdmin } from "@/lib/auth/require-admin";
import { addEmailsToEvent, extractEmails, RosterError } from "@/lib/services/roster-service";

export const runtime = "nodejs";

/**
 * Adds students to an event's roster from pasted email addresses or the text of
 * a CSV file.
 *
 * Addresses are matched only against students already in the directory. Matches
 * are added; anything else is listed in the response so the owner can enroll
 * those people by CSV import.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authorization = await requireAdmin();
  if (authorization instanceof Response) {
    return authorization;
  }

  const { id } = await params;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "We could not read that request." }, { status: 400 });
  }

  const text = (body as { text?: unknown } | null)?.text;

  if (typeof text !== "string" || text.trim() === "") {
    return Response.json({ error: "Paste at least one email address." }, { status: 400 });
  }

  try {
    const result = await addEmailsToEvent({ eventId: id, emails: extractEmails(text) });

    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof RosterError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }
}
