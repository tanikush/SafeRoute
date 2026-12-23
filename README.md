
![CI](https://github.com/tanikush/SafeRoute/actions/workflows/ci.yml/badge.svg)

**A community-powered women's safety web app that helps users make more informed travel decisions.**

🔗 **Live app:** ADD-YOUR-VERCEL-LINK
🎥 **Demo video:** ADD-YOUR-YOUTUBE-LINK

<!-- <img width="1912" height="888" alt="SafeRoute dashboard" src="https://github.com/user-attachments/assets/2361f1a1-e158-4840-9fea-425340a4752f" /> -->
<img width="1917" height="992" alt="Screenshot 2026-12-23 112734" src="https://github.com/user-attachments/assets/44a755a3-ea3a-41a5-90f2-885fb8636112" />


## 💡 Problem

A map shows the fastest way, but not whether the road is lit, whether anyone reported a problem there, or whether someone you trust knows you are on the way.

## ✨ Features

- **🆘 SOS** – Gets your location and prepares a WhatsApp message for a trusted contact.
- **🧭 Safer Route** – Orders route options by community reports, roads tagged as lit, then travel time.
- **💡 Street Lighting Monitor** – Shows reported broken streetlights and their review status.
- **📝 Community Reports** – Report dark streets, blocked paths and helpful places; admins review them.
- **🤝 Trusted Contacts** – Save emergency contacts.
- **📍 Journey Sharing** – Share a link showing your last saved location while the app is open.
- **⚠️ Late Journey Alert** – In-app warning when a journey is overdue.
- **🔊 Siren** and **🏥 Nearby Help** – Loud alarm, plus nearby police stations and hospitals.
- **🌐 Dashboard in six languages** and **🌙 dark mode**.

## 🧰 Tech Stack

React, Vite, Supabase, Leaflet, OpenStreetMap, OSRM, Nominatim, Overpass API, Turf.js

## ⚙️ DevOps

- **CI (GitHub Actions):** install, lint, build, Docker image build and smoke test on pushes to `main` and on pull requests.
- **Docker:** multi-stage build served by nginx, with a health check.
- **CD:** Vercel deploys automatically from `main`.

## 🚀 Run Locally

```bash
git clone https://github.com/tanikush/SafeRoute.git
cd SafeRoute
cp .env.example .env   # add your Supabase URL and publishable key
npm install
npm run dev
```

### With Docker

```bash
docker compose up --build
```

Open http://localhost:8080

> You need a Supabase project with the tables `trusted_contacts`, `journeys`, `safety_reports`, `app_admins` and the functions `get_shared_journey`, `review_safety_report`.

## 🔭 Next Steps

- Notify trusted contacts automatically when a journey is overdue
- Walking routes
- Richer safety scoring

## ⚠️ Important Note

SafeRoute is a prototype, not an emergency service. Route suggestions do not guarantee safety, community reports may be outdated, and SOS does not contact emergency services. In an emergency in India, call **112**.
