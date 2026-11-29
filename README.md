# Bulk SMS Sender

Ek simple website: aap ek message likhte ho, bahut saare numbers add karte ho, aur ek click mein sabko wahi message chala jata hai. Live phone preview mein dikhta hai ki receivers ko kya milega. Progress bar mein har number ka sent/failed status dikhta hai.

**Stack:** Node.js + Express + Twilio (frontend: plain HTML/CSS/JS, koi build step nahi)

## Pehle ye samajh lo: "apna number primary" kaise kaam karega

Website browser se aapki personal SIM use nahi kar sakti. SMS bhejne ke 2 tareeke hain:

1. **SMS provider (Twilio)**: Twilio ka number/sender ID se SMS jata hai. Ye project isi par bana hai.
2. **Android phone as gateway**: aapka apna SIM wala phone SMS bhejta hai (koi SMS-gateway Android app se). Agar aapko apni hi SIM se bhejna hai to bata dena, main ye option add kar dunga.

India ke liye zaroori baatein:
- TRAI ke rules ke mutabiq commercial/bulk SMS ke liye **DLT registration** (sender ID + message template) chahiye. Bina iske Indian numbers par SMS block ho sakte hain.
- Twilio **trial account** sirf aapke *verified* numbers par SMS bhej sakta hai. Sabko bhejne ke liye account upgrade karna padega.
- Sirf unhi logon ko bhejo jinhone message lene ki permission di hai. Unwanted bulk SMS spam hai aur illegal ho sakta hai.

## Setup (step by step)

1. **Node.js install karo** (version 18 ya usse naya): https://nodejs.org
2. **Twilio account banao**: https://www.twilio.com. Console se `Account SID` aur `Auth Token` copy karo, aur ek sender number lo (ya Messaging Service banao).
3. **Project folder mein terminal kholo** aur dependencies install karo:
   ```bash
   npm install
   ```
4. **`.env` file banao**:
   ```bash
   cp .env.example .env        # Windows: copy .env.example .env
   ```
   `.env` kholkar `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` aur `TWILIO_FROM` bharo. `ADMIN_PASSWORD` khali chhodoge to website bina password ke khulegi (sirf aapke computer par). Sirf test karna ho to `.env` ki zaroorat hi nahi, seedha `npm start` chalao.
5. **Pehle test mode mein chalao** (`DRY_RUN=true`, asli SMS nahi jayenge):
   ```bash
   npm start
   ```
   Browser mein kholo: http://localhost:3000, password daalo, message aur numbers daalke "Send" dabao. Progress dikhega par SMS actual mein nahi jayenge.
6. **Live jaane ke liye** `.env` mein `DRY_RUN=false` karo, server restart karo (`Ctrl+C`, phir `npm start`). Top pe pill "Live" dikhayega. Pehle 1-2 apne hi numbers par test karo.

## Website kaise use karein

- **Message**: apna text likho. `{name}` likhoge to har bande ka naam lag jayega (agar naam diya ho).
- **Phone numbers**: ek line mein ek number. Ye formats chalte hain:
  ```
  9876543210
  Rahul, 9123456780
  +14155550123
  ```
  10-digit numbers ke aage automatically `+91` lag jata hai (`DEFAULT_COUNTRY_CODE` se badal sakte ho). Duplicate numbers hat jate hain. CSV bhi import kar sakte ho.
- **Consent checkbox** tick karo, phir Send dabao.

## Folder structure

```
bulk-sms-sender/
├── server.js          # backend: login, number parsing, throttled sending, progress
├── public/index.html  # website (UI + preview)
├── package.json
├── .env.example       # settings ka template
└── README.md
```

## Settings (.env)

| Variable | Matlab |
|---|---|
| `ADMIN_PASSWORD` | Website ka password (khali = bina password, sirf localhost) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio credentials |
| `TWILIO_FROM` | Aapka Twilio sender number (`+1415...`) |
| `TWILIO_MESSAGING_SERVICE_SID` | Number ki jagah Messaging Service (DLT/sender ID ke saath) |
| `DRY_RUN` | `true` = test mode, `false` = live |
| `DEFAULT_COUNTRY_CODE` | Default `+91` |
| `MAX_RECIPIENTS` | Ek batch mein max numbers (default 200) |
| `SEND_DELAY_MS` | Do SMS ke beech delay (default 1100 ms) |

## Common problems

- **"Wrong password"**: `.env` mein `ADMIN_PASSWORD` check karo, aur `.env` badalne ke baad server restart karo.
- **Failed: unverified number**: Twilio trial mein number pehle verify karna padta hai.
- **Failed: blocked / not allowed (India)**: DLT registration aur approved template chahiye.
- **Mode "Test" hi dikh raha hai**: `DRY_RUN=false` karo aur Twilio SID, Token aur sender (`TWILIO_FROM` ya Messaging Service) teeno bharo.

## Internet par deploy karna ho to

- Internet par daalne se pehle `ADMIN_PASSWORD` zaroor set karo, warna koi bhi aapke Twilio credits se SMS bhej sakta hai. HTTPS bhi lagao (Render, Railway, VPS + Nginx, etc.).
- `.env` file kabhi GitHub par upload mat karo.
