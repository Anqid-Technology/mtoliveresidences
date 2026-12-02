/**
 * Runs on every verified Netlify Forms submission (tour, inquiry, waitlist).
 * 1. Emails the lead to the leasing inbox (LEAD_NOTIFY_TO).
 * 2. Emails the renter a short confirmation when LEAD_NOTIFY_FROM is set.
 * Uses the Resend REST API (RESEND_API_KEY). With no key configured it logs and exits.
 */
import type { FormSubmittedEvent } from '@netlify/functions';

type Fields = Record<string, string | undefined>;

const RESEND_URL = 'https://api.resend.com/emails';

const LABELS: Record<string, string> = {
  tour: 'Tour request',
  inquiry: 'Inquiry',
  waitlist: 'Waitlist request',
};

const FIELD_ORDER = [
  'name', 'email', 'phone', 'tour_type', 'unit_type', 'unit', 'move_in', 'budget',
  'slot_1', 'slot_2', 'slot_3', 'message', 'sms_consent', 'source_page',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
];

const pretty = (key: string) => key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

function leadHtml(formName: string, fields: Fields) {
  const rows = FIELD_ORDER.filter((k) => fields[k]).map(
    (k) => `<tr><td style="padding:6px 12px 6px 0;color:#6B6A67">${escape(pretty(k))}</td><td style="padding:6px 0">${escape(fields[k] ?? '')}</td></tr>`,
  );
  return `<div style="font-family:Arial,sans-serif;color:#33302B">
    <p style="border-left:6px solid #DD6312;padding-left:12px;font-weight:bold">${LABELS[formName] ?? formName} from the website</p>
    <table>${rows.join('')}</table>
    <p style="color:#6B6A67;font-size:12px">Reply to this email to answer the renter directly.</p>
  </div>`;
}

function confirmationHtml(formName: string, fields: Fields) {
  const first = (fields.name ?? '').split(' ')[0] || 'there';
  const body =
    formName === 'tour'
      ? 'We received your tour request and will confirm a time shortly.'
      : formName === 'waitlist'
        ? 'You are on the list. We will email you when a matching residence opens.'
        : 'We received your inquiry and will reply shortly.';
  return `<div style="font-family:Arial,sans-serif;color:#33302B">
    <p style="border-left:6px solid #DD6312;padding-left:12px;font-weight:bold">Mt Olive Signature Residences</p>
    <p>Hi ${escape(first)},</p>
    <p>${body}</p>
    <p style="color:#6B6A67;font-size:12px">1001 17th St NE, Washington, DC 20002 · Equal Housing Opportunity</p>
  </div>`;
}

async function send(apiKey: string, payload: Record<string, unknown>) {
  const res = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}

export default {
  async formSubmitted(event: FormSubmittedEvent) {
    const apiKey = Netlify.env.get('RESEND_API_KEY');
    const to = Netlify.env.get('LEAD_NOTIFY_TO');
    const from = Netlify.env.get('LEAD_NOTIFY_FROM') ?? 'Mt Olive Residences <onboarding@resend.dev>';
    const submission = event.data as unknown as { form_name?: string; data?: Fields } & Fields;
    const formName = (submission.form_name ?? (submission as Fields)['form-name'] ?? 'inquiry') as string;
    const fields: Fields = submission.data ?? submission;

    if (!apiKey || !to) {
      console.log(`lead-notify: ${formName} received, email not configured (set RESEND_API_KEY and LEAD_NOTIFY_TO).`);
      return;
    }

    const subject = `${LABELS[formName] ?? formName}: ${fields.name ?? 'new lead'}${fields.unit_type ? ` · ${fields.unit_type}` : ''}`;
    await send(apiKey, { from, to: [to], reply_to: fields.email, subject, html: leadHtml(formName, fields) });

    if (fields.email && Netlify.env.get('LEAD_NOTIFY_FROM')) {
      await send(apiKey, { from, to: [fields.email], subject: formName === 'tour' ? 'Your tour request at Mt Olive Signature Residences' : 'We got your message', html: confirmationHtml(formName, fields) });
    }
  },
};
