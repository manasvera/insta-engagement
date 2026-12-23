# insta-engagement

Instagram Lead Inbox for **@aisha.insurance**.

The account gets a lot of comments — mostly emojis and praise — with a few
genuine insurance leads buried in the crowd ("insurance karwado", renewal
requests, price questions). This service surfaces only the genuine ones and
lets Manas reply from one queue.

## What it does

- Scans reel comments and DMs, drops emoji/praise/spam noise
- Queues genuine leads as **Urgent / Hot / Question**
- Flags comments where people publicly posted their phone number or vehicle
  plate, so they can be hidden after the lead is captured
- Editable Hinglish reply templates; replies are always the exact text Manas
  typed — nothing auto-sends
- Comment replies post publicly tagging the person; DM replies go inside the
  existing DM thread
- Leads can be marked replied / converted / dismissed

## Two ways it runs

1. **Muse Space (live today):** the "Instagram Lead Inbox" Space reads and
   replies through Manas's connected Instagram account and refreshes every
   6 hours (10am / 4pm / 10pm / 4am IST), so a fresh queue lands before the
   6–9pm follower peak.
2. **Standalone (this repo):** a dependency-free Node service
   (`src/server.js`) exposing the same inbox API for deployment anywhere,
   talking to Meta's Graph API with Manas's own Meta app token.

## Standalone API

| Endpoint | Purpose |
|---|---|
| `GET /api/leads?status=new` | Genuine comment/DM queue |
| `POST /api/leads/:id/reply` | Send Manas's typed reply (`{ text, channel: "comment" \| "dm" }`) |
| `PATCH /api/leads/:id` | Mark replied / converted / dismissed |
| `POST /api/ingest` | Candidate comments/DMs from a scan; classifier keeps only leads |
| `GET/POST /webhooks/meta` | Meta webhook verification and events |

## Run it

```sh
cp .env.example .env   # fill in Meta app values; never commit .env
npm start              # http://localhost:3000
npm test
```

## Notes for deployment

- DMs require the Instagram messaging permission on the Meta app and can only
  be replied to within Meta's messaging window after the user messages first.
- Never ask customers to share phone or vehicle numbers in public comments.
- No customer data, tokens, or lead records are stored in this repo.
