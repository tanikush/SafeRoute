# 🛡️ SafeRoute — Community-Powered Women's Safety Platform

**Plan your journey. Stay connected. Make informed travel decisions.**

SafeRoute is a web-based women's safety platform designed to help users make more informed travel decisions through community-reported safety information, route suggestions, nearby assistance discovery, and journey sharing with trusted contacts.

> **Note:** SafeRoute is a safety-support prototype. Its information and suggestions do not guarantee personal safety and are not a replacement for emergency services.

## ✨ Features

### 🆘 SOS Assistance
- Retrieves the user's current GPS location.
- Prepares a location-sharing message for a trusted contact through WhatsApp.
- Provides a reminder of India's emergency number **112**.
- Does not automatically send messages or contact emergency services.

### 🧭 Safer Route Suggestions
- Accepts starting point and destination.
- Uses OpenStreetMap-based geocoding and OSRM routing.
- Displays available route alternatives on an interactive map.
- Considers nearby community safety reports.
- Includes an experimental OpenStreetMap lighting-data integration, which is still under development.

### 📝 Community Safety Reports
Users can submit reports about:
- Broken streetlights
- Isolated stretches
- Blocked walkways
- Helpful public places

Reports are stored in Supabase and can be reviewed through the admin interface.

### 📍 Nearby Help
- Helps users find nearby police stations and hospitals.
- Uses Google Maps search links for location discovery.

### 🤝 Trusted Contacts
- Add and manage trusted contacts.
- Store contact details for emergency and journey-sharing workflows.

### 🚶 Journey Companion
- Start, save, and manage a journey.
- Store destination and expected arrival information.
- Share a journey link with a trusted contact.
- Track location while the application remains active.
- Finish or cancel an active journey.

### ⚠️ Late Journey Alert
- Checks for overdue active journeys.
- Displays an alert when a journey is overdue.

### 🔊 Emergency Siren
- Browser-based repeating siren sound.
- Can be stopped by the user.
- Requires the application to remain open and the device to allow audio playback.

## 🧰 Tech Stack

| Category | Technology |
|---|---|
| Frontend | React |
| Build Tool | Vite |
| Backend / Database | Supabase |
| Authentication | Supabase Auth |
| Maps | Leaflet |
| Map Data | OpenStreetMap |
| Route Engine | OSRM |
| Geocoding | Nominatim |
| Geographic Analysis | Turf.js |
| Nearby Assistance | Google Maps links |

## 🏗️ System Architecture

```mermaid
flowchart TD
    U["User"] --> UI["React + Vite Frontend"]

    UI --> AUTH["Supabase Authentication"]
    UI --> DB["Supabase Database"]

    DB --> REPORTS["Community Safety Reports"]
    DB --> CONTACTS["Trusted Contacts"]
    DB --> JOURNEYS["Journey Records"]

    UI --> MAP["Leaflet Map"]
    UI --> GEO["Nominatim Geocoding"]
    UI --> ROUTE["OSRM Routing"]
    UI --> OSM["OpenStreetMap Tiles"]
    UI --> HELP["Google Maps Search Links"]

    UI --> SOS["SOS & WhatsApp Sharing"]
    UI --> SIREN["Browser Audio Siren"]

    ROUTE --> MAP
    OSM --> MAP
    REPORTS --> MAP
```

## 🔄 How It Works

1. The user signs in using the authentication system.
2. The user chooses a feature such as route suggestions, nearby help, or journey sharing.
3. The frontend communicates with Supabase for stored application data.
4. External map services provide map tiles, geocoding, and route information.
5. Community reports are used as additional context for route evaluation.
6. The user can share journey information with trusted contacts.

## ⚙️ Getting Started

### Prerequisites

- Node.js and npm
- A Supabase project
- Git

### Installation

```bash
git clone https://github.com/tanikush/SafeRoute.git
cd SafeRoute
npm install
```

### Environment Variables

Create a `.env` file in the project root and configure the Supabase credentials expected by the application.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Do not commit real credentials or secret keys to GitHub.

### Run Locally

```bash
npm run dev
```

Open the localhost URL shown in your terminal.

## ⚠️ Current Limitations

- OpenStreetMap lighting information is incomplete and may be unavailable for some locations.
- Mapped streetlights do not confirm that lights are currently working or switched on.
- Route suggestions are not certified safe routes.
- SOS prepares a WhatsApp location-sharing message; it does not automatically contact emergency services.
- Journey location tracking depends on browser permissions and the application remaining active.
- Late journey alerts depend on the application checking stored journey information.
- Community reports may be incomplete, inaccurate, or outdated.
- Nearby assistance discovery uses external Google Maps search links.

## 🚀 Future Improvements

- Reliable lighting-data integration and better coverage.
- More detailed route evaluation using lighting and community evidence.
- Consent-based automatic journey check-ins and overdue notifications.
- Improved emergency workflows and contact notification options.
- Better verification and moderation of community reports.
- Expanded location coverage beyond the initial Ajmer prototype.

## 🔐 Privacy & Safety

SafeRoute uses location information for route discovery and journey-related features. Users should grant location permissions only when needed and share journey links only with trusted people.

Never treat application-generated route scores or community reports as a guarantee of safety.

## 📄 License

Add a license before distributing or accepting contributions to the project.

---

**Built as a community-focused women's safety technology project.**