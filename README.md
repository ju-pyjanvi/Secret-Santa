<div align="center">

# 🎄 Stranger Santa 🎅

### Someone far away is waiting to hear from you.

❄️ ✨ 🦌 🦌 🦌 🛷 🎁 ✨ ❄️

**[🎁 Visit the workshop](https://secretsanta-wine-rho.vercel.app/)**

</div>

Write a gift for a stranger. Receive one back, sealed until Christmas.

## 🌟 How it works

```mermaid
flowchart LR
  A[✍️ Write a gift] --> B[🔑 Get your code]
  B --> C[⏳ Wait for Christmas]
  C --> D[🎁 Unwrap]
  D --> E[💌 Say thank you]
```

## 🎁 Open a present to learn more

<details>
<summary>🌍 <b>Global pool (18+)</b></summary>

Write a note, a wish or share a link. You receive the gift that was waiting in the pool, and yours waits for the next person. It opens on 25 December in your time zone.
</details>

<details>
<summary>👯 <b>Friends rooms</b></summary>

1. Join with a new, hard-to-guess room code. You are the host.
2. Share the invite link.
3. Once 3 or more have joined, press **Match now**.
4. Write a gift for your person and unwrap yours on Christmas.
</details>

<details>
<summary>✨ <b>Festive extras</b></summary>

A flying sleigh, twinkling lights, falling snow, a countdown, confetti and a catch-the-gift game.
</details>

<details>
<summary>🔒 <b>Stay safe</b></summary>

Keep your gift code private. Don’t share personal details in messages. Be careful with links from strangers, and report anything unkind.
</details>

## 🛠️ Santa’s workshop

Plain HTML, CSS and JavaScript, one Vercel serverless function and Upstash Redis.

```
index.html     the website
api/santa.js   signups, matching and gifts
package.json
```

## 🚀 Run your own

1. Fork this repo and import it into Vercel.
2. Connect an Upstash Redis database to the project.
3. Redeploy.

To test early unwrapping, set `OPEN_AT` (for example `2026-12-01T00:00:00Z`) and redeploy. Remove it before launch. Friends cannot send gifts once that time has passed.

## 📝 Wish list

- [ ] Rate limiting
- [ ] Stronger moderation
- [ ] Email reminders

<div align="center">

**Made with ❤️ and a lot of snow by [@ju-pyjanvi](https://github.com/ju-pyjanvi)** ⛄

</div>
