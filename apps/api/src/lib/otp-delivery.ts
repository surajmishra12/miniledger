/**
 * OTP delivery adapters (architecture.md §7.2).
 * Assignment mode prints the code to the local server log; production emails it via Resend.
 */
import type { Logger } from './logger';

export type OtpMessage = {
  challengeId: string;
  identifierType: 'PHONE' | 'EMAIL';
  identifier: string;
  code: string;
};

export type OtpDelivery = { send(message: OtpMessage): Promise<void> };

/** Writes the code to the server log — the assignment's "mock OTP". Never used in production. */
export function createLogDelivery(logger: Logger): OtpDelivery {
  return {
    async send({ challengeId, identifier, code }) {
      logger.info(`MiniLedger mock OTP [${challengeId}] for ${identifier}: ${code}`);
    },
  };
}

export const RESEND_ENDPOINT = 'https://api.resend.com/emails';
export const RESEND_TIMEOUT_MS = 10_000;

/**
 * The sign-in email (architecture.md §7.2): the code, its lifetime and why it was sent; no personal
 * data and no links. A complete, plain HTML document with a matching text part reads as an
 * ordinary transactional message to spam filters, unlike a bare fragment.
 */
export function otpEmail(code: string) {
  const text = [
    `Your MiniLedger sign-in code is ${code}`,
    '',
    'Enter it in the app to sign in. It expires in 5 minutes and can be used once.',
    '',
    "Someone asked to sign in to MiniLedger with this email address. If it wasn't you, you can ignore this email; nobody can sign in without the code.",
    '',
    'MiniLedger, a personal ledger for money you lend and borrow.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your MiniLedger sign-in code</title></head>
<body style="margin:0;padding:0;background:#FAF7F2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F2;padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#FFFFFF;border:1px solid #E6DCD2;border-radius:16px;font-family:Arial,Helvetica,sans-serif;color:#2A1B17">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:700"><span style="color:#B4472B">Mini</span>Ledger</td></tr>
<tr><td style="padding:8px 28px 0;font-size:16px;line-height:24px">Your sign-in code is</td></tr>
<tr><td style="padding:12px 28px;font-size:32px;line-height:40px;font-weight:700;letter-spacing:6px">${code}</td></tr>
<tr><td style="padding:0 28px 20px;font-size:15px;line-height:22px">Enter it in the app to sign in. It expires in 5 minutes and can be used once.</td></tr>
<tr><td style="padding:16px 28px 28px;border-top:1px solid #E6DCD2;font-size:13px;line-height:20px;color:#6B5A53">Someone asked to sign in to MiniLedger with this email address. If it wasn&#39;t you, you can ignore this email; nobody can sign in without the code.</td></tr>
</table>
<p style="margin:16px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#8C7B73">MiniLedger, a personal ledger for money you lend and borrow.</p>
</td></tr>
</table>
</body>
</html>`;

  return { subject: `${code} is your MiniLedger sign-in code`, text, html };
}

/**
 * Resend's REST API with a hard timeout. Any non-2xx, network error or timeout rejects, so the
 * caller marks the challenge FAILED and never reports an undelivered code as sent.
 * The challenge ID is the idempotency key: a retried call cannot send a second email.
 */
export function createResendDelivery(options: {
  apiKey: string;
  from: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): OtpDelivery {
  const doFetch = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? RESEND_TIMEOUT_MS;
  return {
    async send({ challengeId, identifierType, identifier, code }) {
      if (identifierType !== 'EMAIL') throw new Error('Resend delivers email codes only');
      const response = await doFetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `otp-${challengeId}`,
        },
        body: JSON.stringify({ from: options.from, to: [identifier], ...otpEmail(code) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        // The body may echo the address; report the status only.
        throw new Error(`Resend responded with HTTP ${response.status}`);
      }
    },
  };
}
