# 🚀 VacciTrack — Free Deployment Guide
## Render (Free API) + Supabase (Free PostgreSQL)

---

## 💰 Cost Comparison

| Stack | Monthly Cost |
|-------|-------------|
| ~~DigitalOcean App + Managed DB~~ | ~~$20/mo~~ |
| **Render Free + Supabase Free** | **$0/mo** ✅ |
| Render Starter + Supabase Free (no sleep) | $7/mo |

---

## 🏗️ Free Stack Architecture

```
Android App
    │
    ▼ HTTPS
Render.com (Free Web Service)
  Node.js API — sleeps after 15min idle*
    │
    ▼ SSL
Supabase (Free PostgreSQL)
  500 MB storage, 2 GB bandwidth/mo
    │
Firebase (Free Spark Plan)
  Auth + FCM push notifications
```

> *Free tier sleeps after 15 min of inactivity. First request takes ~30s to wake up.
> Upgrade to Render Starter ($7/mo) to keep it always-on.

---

## STEP 1 — Firebase (Free Forever)

### 1.1 Create Project
1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. **Add project** → name: `vaccitrack` → Create
3. Left menu → **Build → Authentication → Get started**
4. Enable **Google** sign-in method

### 1.2 Get Service Account Key
1. ⚙️ Project Settings → **Service accounts** tab
2. Click **Generate new private key** → download JSON
3. Keep this file safe — you'll paste it into Render

### 1.3 Get Android Config
1. Project Settings → **Add app** → Android
2. Package: `com.yourname.vaccitrack`
3. Download `google-services.json` → put in `android/app/`

---

## STEP 2 — Supabase Free PostgreSQL

### 2.1 Create Project
1. Go to [supabase.com](https://supabase.com) → **Start for free**
2. Sign up → **New project**
3. Settings:
   - **Name**: `vaccitrack`
   - **Database Password**: set a strong password (save it!)
   - **Region**: Southeast Asia (Singapore)
4. Click **Create new project** — takes ~2 minutes

### 2.2 Get Connection String
1. Left menu → ⚙️ **Project Settings** → **Database**
2. Scroll to **Connection string** → select **URI** tab
3. Copy the string — replace `[YOUR-PASSWORD]` with your password:
   ```
   postgresql://postgres:[YOUR-PASSWORD]@db.XXXX.supabase.co:5432/postgres
   ```
4. **Save this** — needed in Step 4

### 2.3 Run Database Migration
```bash
# On your computer:
cd vaccitrack-backend
cp .env.example .env

# Edit .env — paste your Supabase DATABASE_URL
nano .env

# Run migration:
npm install
npm run db:migrate
# → ✅ Migration complete!
```

---

## STEP 3 — Push to GitHub

```bash
cd vaccitrack-backend

git init
git add .
git commit -m "VacciTrack backend"

# Create new repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/vaccitrack-backend.git
git branch -M main
git push -u origin main
```

---

## STEP 4 — Deploy on Render (Free)

### 4.1 Create Web Service
1. Go to [render.com](https://render.com) → **Get Started for Free**
2. Sign up with GitHub → **New +** → **Web Service**
3. Connect your `vaccitrack-backend` repo
4. Settings:
   - **Name**: `vaccitrack-api`
   - **Region**: Singapore
   - **Branch**: `main`
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `node src/app.js`
   - **Plan**: **Free** ($0/mo)

### 4.2 Set Environment Variables
Click **Environment** → **Add Environment Variable**:

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `DATABASE_URL` | *(paste Supabase URI from Step 2.2)* |
| `FIREBASE_SERVICE_ACCOUNT` | *(paste Firebase JSON — one line)* |
| `ALLOWED_ORIGINS` | `*` |
| `LINE_CHANNEL_SECRET` | *(from LINE Developers Console)* |
| `LINE_CHANNEL_ID` | *(from LINE Developers Console)* |

> **Convert Firebase JSON to one line:**
> ```bash
> cat firebase-key.json | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)))"
> ```

### 4.3 Deploy
- Click **Create Web Service**
- Watch build logs — takes ~3 minutes
- You'll get a URL: `https://vaccitrack-api.onrender.com`

---

## STEP 5 — Test

```bash
# Health check (may take 30s first time if sleeping)
curl https://vaccitrack-api.onrender.com/health

# Expected:
# {"status":"ok","db":"connected","timestamp":"..."}
```

---

## STEP 6 — Update Android App

In `android/app/build.gradle.kts`:
```kotlin
buildConfigField(
  "String", "API_BASE_URL",
  "\"https://vaccitrack-api.onrender.com/api/\""
)
```

---

## 🔔 Free Tier Limits

| Service | Free Limit | Notes |
|---------|-----------|-------|
| Render | 750 hrs/mo | Sleeps after 15min idle |
| Supabase DB | 500 MB | ~500,000 vaccine records |
| Supabase bandwidth | 5 GB/mo | More than enough |
| Firebase Auth | 10,000 users/mo | Free forever |
| Firebase FCM | Unlimited | Free forever |

---

## 💡 Upgrade Path (when you have users)

| Need | Solution | Cost |
|------|----------|------|
| No sleep / faster | Render Starter | +$7/mo |
| More DB storage | Supabase Pro | +$25/mo |
| Both | Render Starter + Supabase Pro | $32/mo |

---

## 🐛 Troubleshooting

| Problem | Fix |
|---------|-----|
| First request slow (~30s) | Normal — free tier sleeping. Upgrade to Starter if annoying |
| `db: disconnected` | Check DATABASE_URL in Render env vars |
| Firebase errors | Make sure JSON has no line breaks |
| Migration fails | Make sure Supabase password has no special chars like `@` or `/` |

---

## 🔄 Auto-Deploy

Every `git push origin main` → Render auto-deploys ✅

```bash
git add .
git commit -m "Update"
git push origin main
# → Render rebuilds automatically
```

---

*VacciTrack backend — ฟรี 100% สำหรับโปรเจกต์เริ่มต้น 🇹🇭*
