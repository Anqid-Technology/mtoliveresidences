/**
 * Lead forms (tour, inquiry): inline validation with text errors tied to fields,
 * AJAX submit to Netlify Forms, then a redirect to /thank-you. Without JS the
 * form posts natively and Netlify redirects to the form's action.
 */
const MESSAGES: Record<string, string> = {
  valueMissing: 'This field is required.',
  typeMismatch: 'Check the format of this field.',
  patternMismatch: 'Check the format of this field.',
  tooShort: 'This is too short.',
  rangeUnderflow: 'Pick a later time.',
};

function messageFor(input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  const v = input.validity;
  if (v.valid) return '';
  if (v.valueMissing) return input.dataset.errorRequired ?? MESSAGES.valueMissing;
  if (v.typeMismatch && input.type === 'email') return 'Enter an email address like name@example.com.';
  if (v.typeMismatch && input.type === 'tel') return 'Enter a phone number.';
  for (const key of Object.keys(MESSAGES)) if ((v as unknown as Record<string, boolean>)[key]) return MESSAGES[key];
  return 'Check this field.';
}

export function initLeadForm(form: HTMLFormElement) {
  const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea')).filter((f) => f.type !== 'hidden' && f.name !== 'bot-field');
  const status = form.querySelector<HTMLElement>('[data-form-status]');

  const errorEl = (field: HTMLElement) => {
    const id = field.getAttribute('aria-describedby')?.split(' ').find((s) => s.endsWith('-error'));
    return id ? document.getElementById(id) : null;
  };
  const validateField = (field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
    const msg = messageFor(field);
    const el = errorEl(field);
    if (el) el.textContent = msg;
    field.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  };
  fields.forEach((f) => {
    f.addEventListener('blur', () => { if (f.getAttribute('aria-invalid') === 'true' || f.value) validateField(f); });
    f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') validateField(f); });
  });

  form.addEventListener('submit', async (e) => {
    const invalid = fields.filter((f) => !validateField(f));
    if (invalid.length) {
      e.preventDefault();
      invalid[0].focus();
      if (status) { status.textContent = `Please fix ${invalid.length === 1 ? 'the highlighted field' : `${invalid.length} highlighted fields`}.`; }
      return;
    }
    e.preventDefault();
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submit) { submit.disabled = true; submit.dataset.label = submit.textContent ?? ''; submit.textContent = 'Sending'; }
    if (status) status.textContent = '';
    try {
      const res = await fetch(form.getAttribute('action') || location.pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      const redirect = new URL(form.dataset.redirect || form.getAttribute('action') || '/thank-you', location.origin);
      for (const [k, v] of new FormData(form).entries()) {
        if (['slot_1', 'tour_type', 'unit_type', 'unit', 'name'].includes(k) && typeof v === 'string' && v) redirect.searchParams.set(k, v);
      }
      location.assign(redirect.toString());
    } catch {
      if (submit) { submit.disabled = false; submit.textContent = submit.dataset.label ?? 'Send'; }
      if (status) status.textContent = 'That did not send. Check your connection and try again, or call us.';
    }
  });
}

document.addEventListener('astro:page-load', () => {
  document.querySelectorAll<HTMLFormElement>('form[data-lead-form]').forEach(initLeadForm);
});
