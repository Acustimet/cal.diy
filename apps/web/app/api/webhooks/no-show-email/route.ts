import { createHmac } from "node:crypto";
import logger from "@calcom/lib/logger";
import prisma from "@calcom/prisma";
import { WebhookTriggerEvents } from "@calcom/prisma/enums";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const log = logger.getSubLogger({ prefix: ["no-show-email-webhook"] });

function verifySignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  return signature === expected;
}

async function sendNoShowEmail(params: {
  attendeeName: string;
  attendeeEmail: string;
  organizerName: string;
  rescheduleUrl: string;
  eventTitle: string;
}) {
  const { attendeeName, attendeeEmail, organizerName, rescheduleUrl, eventTitle } = params;

  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.EMAIL_FROM ?? "noreply@closedate.io";

  const subject = `We missed each other — let's reschedule`;
  const html = `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px">
      <p>Hi ${attendeeName},</p>
      <p>Looks like we missed each other for <strong>${eventTitle}</strong>.
      I had a slot reserved just for you — no worries, these things happen.</p>
      <p>Whenever you're ready, you can grab another time below:</p>
      <p style="margin:24px 0">
        <a href="${rescheduleUrl}"
           style="background:#111827;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
          Book a new time →
        </a>
      </p>
      <p>Talk soon,<br>${organizerName}</p>
    </div>
  `;

  if (!resendApiKey) {
    log.warn("RESEND_API_KEY not set — no-show email not sent", { attendeeEmail });
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [attendeeEmail],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    log.error("Resend API error", { status: res.status, err });
  } else {
    log.info("No-show follow-up email sent", { attendeeEmail });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("X-Cal-Signature-256");
  const webhookSecret = process.env.CAL_NO_SHOW_WEBHOOK_SECRET;

  if (webhookSecret && !verifySignature(body, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const triggerEvent = payload.triggerEvent as string | undefined;
  if (triggerEvent !== WebhookTriggerEvents.AFTER_GUESTS_CAL_VIDEO_NO_SHOW) {
    // Accept but ignore other trigger types — Cal.diy may send multiple events to the same URL
    return NextResponse.json({ ok: true });
  }

  const booking = payload.payload as Record<string, unknown> | undefined;
  if (!booking) {
    return NextResponse.json({ error: "Missing booking payload" }, { status: 400 });
  }

  const attendees = booking.attendees as Array<{ name: string; email: string }> | undefined;
  const organizer = booking.organizer as { name?: string; email?: string } | undefined;
  const eventTitle = (booking.title as string) ?? "our call";
  const bookingUid = booking.uid as string | undefined;

  if (!attendees?.length || !bookingUid) {
    return NextResponse.json({ error: "Missing attendee data" }, { status: 400 });
  }

  const dbBooking = await prisma.booking.findUnique({
    where: { uid: bookingUid },
    select: { eventType: { select: { slug: true } }, user: { select: { username: true } } },
  });

  const rescheduleUrl = dbBooking
    ? `${process.env.NEXT_PUBLIC_WEBAPP_URL ?? ""}/${dbBooking.user?.username ?? ""}/${dbBooking.eventType?.slug ?? ""}`
    : (process.env.NEXT_PUBLIC_WEBAPP_URL ?? "");

  await Promise.all(
    attendees.map((attendee) =>
      sendNoShowEmail({
        attendeeName: attendee.name,
        attendeeEmail: attendee.email,
        organizerName: organizer?.name ?? "Your Closedate rep",
        rescheduleUrl,
        eventTitle,
      })
    )
  );

  return NextResponse.json({ ok: true });
}
