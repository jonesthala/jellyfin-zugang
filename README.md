# jellyfin-zugang

A small web form for friends **without Discord** to ask for access to a home Jellyfin server. It is the web
counterpart of `/jellyfin-zugang` in [seerr-bot-but-better](https://github.com/jonesthala/seerr-bot-but-better).

The homelab is never reachable from the internet for this: the bot **fetches** new requests from here, shows
Approve/Decline in Discord and in its admin panel, creates the Jellyfin account itself and then tells this site to
send the mail. Requests keep coming in while the homelab is offline; they wait until the bot is back.

```
friend ──► form (Vercel): name, e-mail, wished user name, invite code
                └─► stored in Upstash Redis
homelab bot ──► GET /api/bot/anfragen every 2 minutes (outbound only)
                └─► Discord / panel: ✅ Approve  ❌ Decline
on ✅: bot creates the Jellyfin account ──► POST /api/bot/freigeben
                └─► mail with the guide, Tailscale link, user name and a one-time link to the password
on ❌: POST /api/bot/ablehnen ──► short mail, request deleted
```

- **No password in the mail.** It is stored encrypted (AES-256-GCM, `SECRET_KEY` or a key from `BOT_TOKEN`) for at most 7 days and shown
  exactly once on `/passwort`, after a click (so mail scanners that open links don't use it up).
- **Spam:** an invite code you give to friends, a hidden trap field, 5 tries per hour and IP. At most one open
  request per e-mail.
- **Data:** name and e-mail only, deleted here as soon as you decide (open requests after 30 days).
- No dependencies, no build step, no external fonts or trackers. Pages in German.

## Setup

1. **Vercel:** import this repository (framework preset *Other*). `vercel.json` serves `public/` and the functions
   in `api/`.
2. **Storage:** Vercel → Storage → *Upstash for Redis* (free), connect it to the project. That sets
   `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. **Mail:** an account at [Resend](https://resend.com), add your domain there and the DNS records it shows
   (SPF/DKIM). Create an API key with *sending access* only.
4. **Environment variables** (Vercel → Settings → Environment Variables):

| Name | What |
|---|---|
| `INVITE_CODE` | The code friends type in, at least 6 characters |
| `BOT_TOKEN` | Shared with the bot (`SIGNUP_TOKEN` there), at least 32 random characters |
| `SECRET_KEY` | Optional: encrypts the one-time passwords (default: a key derived from `BOT_TOKEN`) |
| `RESEND_API_KEY` | Resend API key (sending access) |
| `MAIL_FROM` | Sender, e.g. `Jellyfin <jellyfin@example.com>` (domain verified at Resend) |
| `MAIL_REPLY_TO` | Optional: where replies go |
| `PUBLIC_URL` | The site's address for the password link, e.g. `https://zugang.example.com` |
| `OWNER_NAME` | Optional: your name, signs the mails |

5. **Domain (optional):** Vercel → Settings → Domains, add e.g. `zugang.example.com`, then a `CNAME` record at your
   DNS provider as Vercel shows it.
6. **Bot:** in its `.env` `SIGNUP_URL=https://zugang.example.com` and `SIGNUP_TOKEN=<BOT_TOKEN>`.

Random values: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

## Develop

```sh
npm test                    # node:test, fakes for Upstash and Resend
node scripts/vorschau.js    # http://localhost:3999, invite code popcorn-2026, mails only in /dev/mails
```

## License

MIT
