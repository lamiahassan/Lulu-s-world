
const crypto = require('crypto');

function createSession() {
  const expires = Date.now() + 8 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ expires })
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', process.env.SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  return `${payload}.${signature}`;
}

function requireAdmin(req, res) {
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/lulu_admin=([^;]+)/);

  if (!match || !process.env.SESSION_SECRET) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  try {
    const [payload, signature] = match[1].split('.');
    if (!payload || !signature) throw new Error('Invalid session');

    const expected = crypto
      .createHmac('sha256', process.env.SESSION_SECRET)
      .update(payload)
      .digest('base64url');

    const a = Buffer.from(signature);
    const b = Buffer.from(expected);

    if (a.length !== b.length ||
        !crypto.timingSafeEqual(a, b)) {
      throw new Error('Invalid signature');
    }

    const session = JSON.parse(
      Buffer.from(payload, 'base64url').toString()
    );

    if (!session.expires || session.expires < Date.now()) {
      throw new Error('Session expired');
    }

    return true;
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
    return false;
  }
}

module.exports = { createSession, requireAdmin };
