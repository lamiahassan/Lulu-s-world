
const crypto = require('crypto');
const { createSession } = require('./_admin-auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || !process.env.SESSION_SECRET) {
    return res.status(500).json({
      error: 'Admin login is not configured.'
    });
  }

  try {
    const { password } = req.body || {};

    if (typeof password !== 'string') {
      return res.status(400).json({
        error: 'Password is required.'
      });
    }

    const submitted = Buffer.from(password);
    const expected = Buffer.from(adminPassword);

    const valid =
      submitted.length === expected.length &&
      crypto.timingSafeEqual(submitted, expected);

    if (!valid) {
      return res.status(401).json({
        error: 'Incorrect password.'
      });
    }

    const session = createSession();

    res.setHeader('Set-Cookie',
      `lulu_admin=${session}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`
    );

    return res.status(200).json({
      ok: true
    });

  } catch (error) {
    console.error('admin-login:', error);

    return res.status(500).json({
      error: 'Login failed.'
    });
  }
};
