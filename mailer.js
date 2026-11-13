'use strict';
/* Free e-mail sending without extra npm packages.
   Two providers (the admin picks one in the Safety tab):
   - "brevo": Brevo free plan (300 e-mails/day) through its HTTPS API. Works whenever the host allows outgoing HTTPS.
   - "gmail": your own Gmail address + a Google "app password", through smtp.gmail.com port 465 (TLS). Needs the host to allow outgoing port 465.
   Test hooks: MAIL_API (replaces the Brevo URL), SMTP_HOST / SMTP_PORT / SMTP_PLAIN=1 (plain, no TLS, for the local fake server). */
const tls = require('tls'), net = require('net'), crypto = require('crypto'), os = require('os');

const b64 = s => Buffer.from(String(s), 'utf8').toString('base64');
const encWord = s => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64(s) + '?=';

function smtpSend({ user, pass, from, fromName, to, subject, text }) {
  return new Promise((resolve, reject) => {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com', port = Number(process.env.SMTP_PORT || 465), plain = process.env.SMTP_PLAIN === '1';
    let buf = '', step = 0, done = false, sock;
    const finish = e => { if (done) return; done = true; try { sock.destroy(); } catch { } e ? reject(e) : resolve(); };
    const timer = setTimeout(() => finish(new Error('The mail server did not answer in time (is outgoing port ' + port + ' blocked by the host?).')), 20000);
    const msg = [
      'From: ' + encWord(fromName) + ' <' + from + '>', 'To: <' + to + '>', 'Subject: ' + encWord(subject), 'Date: ' + new Date().toUTCString(),
      'Message-ID: <' + crypto.randomBytes(12).toString('hex') + '@' + (from.split('@')[1] || 'localhost') + '>', 'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
      b64(text).replace(/(.{76})/g, '$1\r\n')
    ].join('\r\n');
    const seq = [
      ['EHLO ' + (os.hostname().replace(/[^a-z0-9.-]/gi, '') || 'localhost'), 250],
      ['AUTH LOGIN', 334], [b64(user), 334], [b64(pass), 235],
      ['MAIL FROM:<' + from + '>', 250], ['RCPT TO:<' + to + '>', 250], ['DATA', 354],
      [msg.replace(/^\./gm, '..') + '\r\n.', 250], ['QUIT', 221]
    ];
    const onData = d => {
      buf += d.toString('utf8');
      for (;;) {
        const i = buf.indexOf('\r\n'); if (i < 0) return;
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (/^\d{3}-/.test(line)) continue; /* multi-line reply, wait for the last line */
        const code = Number(line.slice(0, 3));
        if (step === 0) { if (code !== 220) return finish(new Error('Mail server said: ' + line.slice(0, 120))); }
        else {
          const want = seq[step - 1][1];
          if (code !== want) {
            if (step === 4 || code === 535) return finish(new Error('Gmail refused the login. Use a Google "App password" (16 letters), not your normal password.'));
            return finish(new Error('Mail server said: ' + line.slice(0, 160)));
          }
          if (step === seq.length) { clearTimeout(timer); return finish(); }
        }
        sock.write(seq[step][0] + '\r\n'); step++;
      }
    };
    const open = () => { sock.on('data', onData); sock.on('error', e => { clearTimeout(timer); finish(new Error('Could not reach the mail server: ' + e.message)); }); sock.on('close', () => { clearTimeout(timer); finish(step >= seq.length ? undefined : new Error('The mail server closed the connection.')); }); };
    sock = plain ? net.connect(port, host, open) : tls.connect({ host, port, servername: host }, open);
  });
}

async function brevoSend({ key, from, fromName, to, subject, text }) {
  const url = process.env.MAIL_API || 'https://api.brevo.com/v3/smtp/email';
  let r;
  try {
    r = await fetch(url, {
      method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: fromName, email: from }, to: [{ email: to }], subject, textContent: text }), signal: AbortSignal.timeout(20000)
    });
  } catch (e) { throw new Error('Could not reach Brevo: ' + (e.cause && e.cause.code ? e.cause.code : e.message)); }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error('Brevo rejected the API key. Create an API key (not an SMTP key) in Brevo → SMTP & API.');
    throw new Error('Brevo error ' + r.status + (j.message ? ': ' + String(j.message).slice(0, 160) : ''));
  }
}

module.exports = function createMailer({ getSet, decrypt }) {
  const cfg = () => ({ provider: getSet('mail_provider', ''), from: getSet('mail_from', ''), name: (getSet('mail_name', '') || '').replace(/^Velvet Royale$/i, 'Sitara Royale') || 'Sitara Royale', key: decrypt(getSet('mail_key', '')) });
  const configured = () => { const c = cfg(); return !!(['brevo', 'gmail'].includes(c.provider) && c.from && c.key); };
  async function send(to, subject, text) {
    const c = cfg(); if (!configured()) throw new Error('E-mail sending is not set up.');
    if (c.provider === 'brevo') return brevoSend({ key: c.key, from: c.from, fromName: c.name, to, subject, text });
    return smtpSend({ user: c.from, pass: c.key.replace(/\s+/g, ''), from: c.from, fromName: c.name, to, subject, text });
  }
  return { configured, send, cfg };
};
