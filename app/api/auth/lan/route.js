import crypto from 'crypto';

// Auto-login for home-LAN visits. proxy-server.js sets x-shows-lan only for
// 192.168.1.x sockets. Passwords are bcrypt in Mongo, so instead of logging in we
// mint the same token user-authentication-system's create_token makes
// (HS256, {sub, client, exp}, 24h) with its JWT_SECRET, copied into .env.local.
// shortcut: secret is duplicated; if JWT_SECRET rotates, copy it again or this 403s → login form.
const b64url = (s) => Buffer.from(s).toString('base64url');

export async function POST(req) {
  const user = process.env.SHOWS_LAN_USER;
  const secret = process.env.SHOWS_JWT_SECRET;
  if (req.headers.get('x-shows-lan') !== '1' || !user || !secret) {
    return Response.json({ success: false }, { status: 403 });
  }
  const exp = Math.floor(Date.now() / 1000) + 86400;
  const body = `${b64url(JSON.stringify({ typ: 'JWT', alg: 'HS256' }))}.${b64url(JSON.stringify({ sub: user, client: 'shows_project', exp }))}`;
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return Response.json({ success: true, data: { token: `${body}.${sig}` } });
}
