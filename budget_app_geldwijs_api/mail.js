// Het versturen van mails met Resend. De key staat enkel in .env en dus nooit in de Angular-app.
import { Resend } from 'resend';
import { HttpError } from './errors.js';

// Zonder key weigert Resend te starten. Met een plaatshouder start de API wel, enkel het versturen mislukt dan.
const resend = new Resend(process.env.RESEND_API_KEY || 're_geen_key');

export const APP_NAME = 'Geldwijs';
const FOOTER = 'De code werkt een uur. Geef ze aan niemand door. Heb je dit niet zelf gevraagd, dan mag je deze mail negeren.';

// De opmaak van elke mail. text en code komen altijd van onszelf, nooit rechtstreeks van een gebruiker.
function layout(text, code) {
  const codeBlock = code
    ? `<p style="margin:20px 0;padding:14px 0;background:#ffffff;border-radius:12px;font-size:28px;font-weight:700;letter-spacing:6px">${code}</p>
       <p style="margin:0;font-size:13px;line-height:1.5">${FOOTER}</p>`
    : '';
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="color-scheme" content="light only">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<style>:root{color-scheme:light only}a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;font:inherit!important}</style></head>
<body style="margin:0;background:#f7d9e3;font-family:-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;color:#4a1230">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:420px;background:#fdf3f6;border-radius:20px"><tr><td style="padding:28px 24px;text-align:center">
<p style="margin:0;font-size:20px;font-weight:700">${APP_NAME}</p>
<p style="margin:14px 0 0;font-size:15px;line-height:1.5">${text}</p>
${codeBlock}
</td></tr></table></td></tr></table></body></html>`;
}

// De fout van Resend tonen we enkel in de logs. De client krijgt geen details te zien.
export async function sendMail(to, subject, text, code = '') {
  const { error } = await resend.emails.send({
    from: process.env.MAIL_FROM,
    to: to,
    subject: subject,
    html: layout(text, code),
    text: code ? `${text}\n\n${code}\n\n${FOOTER}` : text,
  });
  if (error) {
    console.error('Mail niet verstuurd:', error.message);
    throw new HttpError(502, 'De mail kon niet verstuurd worden');
  }
}
