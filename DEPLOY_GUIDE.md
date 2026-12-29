# Deployment Guide — Vercel (Recommended All-in-One) + MongoDB Atlas

This app is an **Offline-First Progressive Web App (PWA)** with built-in **MongoDB Atlas Cloud Sync**.
- **Offline:** Works 100% locally in **Dexie.js (IndexedDB)** even with zero internet.
- **Online:** Syncs with **MongoDB Atlas** via the built-in **Vercel Serverless Functions** in `/api/`.

> **IMPORTANT SECURITY FIRST**
> 1. Never commit `mongodb+srv://` links or passwords to GitHub or `.env` files.
> 2. If your previous password was shared anywhere, **rotate it in MongoDB Atlas → Database Access** before deploying.
> 3. **`.gitignore`** already blocks `.env`, `*.env`, `atlas-credentials.env`, `node_modules/`, and `pre/`.

---

## Option A — Vercel (Easiest: Frontend + MongoDB API Together)

### Step 1: MongoDB Atlas Setup
1. Log in to [MongoDB Atlas](https://cloud.mongodb.com/).
2. **Database Access:** Rotate the password for `sceqcdocuments_db_user` and save the new password.
3. **Network Access:** Click **Add IP Address → Allow Access from Anywhere (`0.0.0.0/0`) → Confirm**.
4. Copy your connection string (include `?retryWrites=true&w=majority`).

### Step 2: Push to GitHub & Import in Vercel
1. Push this project folder to your GitHub repository (leave **Root Directory** as `./` — do NOT set it to `server/`).
2. On [Vercel.com](https://vercel.com), click **Add New → Project** and import your GitHub repository.
3. Settings:
   - **Framework Preset:** `Other`
   - **Root Directory:** `./` (default)
   - **Build Command:** *(leave empty)*
   - **Output Directory:** *(leave empty / `.`)*
   - **Node.js Version:** `26.x` (now pinned in `package.json` → `engines.node`)
4. Under **Environment Variables**, add:
   - `MONGODB_URI` = `mongodb+srv://sceqcdocuments_db_user:<NEW_PASSWORD>@cluster0.t1o3shi.mongodb.net/?retryWrites=true&w=majority`
   - `DB_NAME` = `SouthernCoastPackingDB`
   - `SYNC_API_KEY` = *(create a strong secret, e.g., `SCE-2026-x9K4pL7mQ2rT`)*
   - `CORS_ORIGIN` = `*` *(or your exact Vercel URL after first deploy)*
5. Click **Deploy**.
   - Note: `npm warn Unknown env config "cache-dir"` is a harmless Vercel/npm notice — it does **not** break the build.

### Step 3: Connect Your App to MongoDB Atlas
1. Open your deployed Vercel URL (e.g., `https://your-project.vercel.app`) and sign in as **Admin** (`admin` / `admin123` on first run — change this immediately in User Management!).
2. Go to **Settings → Online Cloud Sync (MongoDB Atlas)**.
3. Click **Use This Site URL** (auto-fills your Vercel URL).
4. Enter the exact **Sync API Key** (`SYNC_API_KEY`) you added in Vercel Environment Variables.
5. Click **Save & Test Connection**.
6. On your **first device** with existing data, click **Push Local → Cloud** once.
7. On **Android / iPhone / other PCs**, enter the same URL & Sync Key and click **Pull Cloud → Local**.

---

## Option B — GitHub Pages (Frontend) + Render (Backend `server/`)
If you prefer separate hosting:
1. Enable **GitHub Pages** on `main` / `/ (root)`.
2. Deploy `server/` on [Render.com](https://render.com) (using `render.yaml`) with `MONGODB_URI`, `DB_NAME`, `SYNC_API_KEY`, and `CORS_ORIGIN=https://<your-username>.github.io`.
3. Paste your Render HTTPS URL + `SYNC_API_KEY` in **Settings → Online Cloud Sync**.
