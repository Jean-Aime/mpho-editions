import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getVilla } from '@/lib/content';
import { DEFAULT_FROM_ADDRESS, INQUIRY_RECIPIENT } from '@/lib/email';
import { EMPTY_INQUIRY, inquirySchema } from '@/lib/validation';

export const runtime = 'nodejs';

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse({
    ...EMPTY_INQUIRY,
    ...(typeof body === 'object' && body !== null ? body : {}),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? 'Please check the form and try again.' },
      { status: 422 }
    );
  }

  const values = parsed.data;
  const villa = getVilla(values.villa);

  const summary = [
    `Name: ${values.name}`,
    `Email: ${values.email}`,
    `Arrival: ${values.arrival || 'not specified'}`,
    `Guests: ${values.guests}`,
    `Villa: ${villa ? `${villa.name} (${villa.slug})` : 'no preference'}`,
    '',
    values.message || '(no message)',
  ].join('\n');

  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    // Local/preview environments without email credentials: log and accept, so the
    // form flow is testable without leaking an API key into the project.
    console.info('[inquiry] RESEND_API_KEY not set — enquiry not emailed:\n%s', summary);
    return NextResponse.json({ ok: true, delivered: false });
  }

  const resend = new Resend(apiKey);

  try {
    const { error } = await resend.emails.send({
      from: DEFAULT_FROM_ADDRESS,
      to: [INQUIRY_RECIPIENT],
      replyTo: values.email,
      subject: `Enquiry — ${values.name}${villa ? ` · ${villa.name}` : ''}`,
      text: summary,
      html: `<div style="font-family:Georgia,serif;color:#111;line-height:1.6">
        <h2 style="font-weight:400">New enquiry</h2>
        <p><strong>Name:</strong> ${escapeHtml(values.name)}<br/>
        <strong>Email:</strong> ${escapeHtml(values.email)}<br/>
        <strong>Arrival:</strong> ${escapeHtml(values.arrival || 'not specified')}<br/>
        <strong>Guests:</strong> ${values.guests}<br/>
        <strong>Villa:</strong> ${escapeHtml(villa ? `${villa.name} (${villa.slug})` : 'no preference')}</p>
        <p style="white-space:pre-wrap">${escapeHtml(values.message || '(no message)')}</p>
      </div>`,
    });

    if (error) {
      console.error('[inquiry] Resend rejected the message:', error.message);
      return NextResponse.json({ error: 'We could not send that. Please try again.' }, { status: 502 });
    }
  } catch (error) {
    console.error('[inquiry] Unexpected send failure:', error);
    return NextResponse.json({ error: 'We could not send that. Please try again.' }, { status: 502 });
  }

  return NextResponse.json({ ok: true, delivered: true });
}
