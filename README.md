# ◈ Ritual — Habit Tracker

A beautiful, production-ready habit tracking app built with Python & Flask.
Features per-user accounts, 6 colour themes, streak tracking, and insights.

---

## ✦ Features
- **Auth** — Sign up / Sign in with secure password hashing
- **Per-user data** — Each user's habits are completely private
- **7-day grid** — Check off habits for any day in the past week
- **Streaks** — Live streak counter per habit
- **6 Themes** — Forest 🌿, Ocean 🌊, Sunset 🌅, Midnight 🌙, Rose 🌸, Ember 🔥
- **Insights** — Stats cards + animated progress bars
- **SQLite** (local) / **PostgreSQL** (production) via SQLAlchemy

---

## ✦ Run Locally

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Run
python app.py

# 3. Open
http://localhost:5000
```

The SQLite database (`ritual.db`) is created automatically on first run.

---

## ✦ Deploy to Render (Free Tier)

1. Push your code to a **GitHub** repository
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your GitHub repo
4. Render auto-detects `render.yaml` — just click **Deploy**
5. Set environment variable `SECRET_KEY` to a long random string

> **Note:** Render's free tier uses an ephemeral filesystem — the SQLite DB
> resets on each deploy. For persistence, add a free **PostgreSQL** database
> on Render and set the `DATABASE_URL` environment variable.

---

## ✦ Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

railway login
railway init
railway up
```

Set `SECRET_KEY` and optionally `DATABASE_URL` in Railway's dashboard.

---

## ✦ Deploy to Heroku

```bash
heroku create your-ritual-app
heroku config:set SECRET_KEY=your-random-secret
git push heroku main
```

Add the `heroku-postgresql` addon for a persistent database:
```bash
heroku addons:create heroku-postgresql:mini
```

---

## ✦ Environment Variables

| Variable      | Description                          | Default              |
|---------------|--------------------------------------|----------------------|
| `SECRET_KEY`  | Flask session secret (change this!)  | dev fallback         |
| `DATABASE_URL`| Database connection string           | `sqlite:///ritual.db`|

---

## ✦ Project Structure

```
ritual_v2/
├── app.py              ← Flask app + routes + models
├── requirements.txt
├── Procfile            ← For Render / Railway / Heroku
├── render.yaml         ← One-click Render config
├── runtime.txt
├── templates/
│   ├── auth.html       ← Login + Signup page
│   └── index.html      ← Main app
└── static/
    ├── css/style.css
    └── js/app.js
```
