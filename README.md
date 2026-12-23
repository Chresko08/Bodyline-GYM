# Bodyline Gym

A modern, fluid web experience for **Bodyline Gym** in Civil Lines, Prayagraj, crafted around Apple's fluid interface principles — translucent materials, optical typography, spring physics, and gesture-driven interactions with zero build dependencies.

**Live Site:** https://chresko08.github.io/Bodyline-GYM/

## Key Features

- **Adaptive Dark & Light Mode**: Defaults to a dark obsidian glass aesthetic with a smooth, eased theme toggle persisted in `localStorage`.
- **Live Gym Hours & Status Pill**: Real-time `Asia/Kolkata` (IST) open/closed indicator for Morning (`5:00 AM – 10:00 AM`) and Evening (`5:00 PM – 9:00 PM`) batches, Monday–Saturday.
- **Gesture-Driven Facility Gallery Lightbox**: Built with Pointer Events and a custom spring physics engine featuring 1:1 drag tracking, momentum projection, rubber-banding at boundaries, drag-down-to-dismiss, double-tap/button zoom, and keyboard navigation.
- **Structured Workout Schedules**: Three full training splits with **Beginner**, **Intermediate**, and **Advanced** progressions switched via spring-animated Apple segmented controls.
- **Interactive BMI & Daily Calorie Estimator**: Instant slider and segmented-control feedback using the Mifflin-St Jeor equation with a spring-animated BMI gauge, daily calorie target, maintenance calories, and protein recommendations.
- **Head Coach Profile**: Dedicated profile for **Mo. Javed** (`09838070671`) with direct Call and WhatsApp actions.
- **Floating Quick-Action Dock & Draggable Bottom Sheet**: Translucent floating dock and spring-animated draggable sheet for instant Call, WhatsApp, and Google Maps directions.
- **Member Highlights & Embedded Map**: Direct links to Bodyline Gym's Google Maps listing alongside an embedded interactive map and transparent monthly membership details (`₹1000 / Month`).
- **Accessibility First**: Full support for `prefers-reduced-motion`, `prefers-reduced-transparency`, and `prefers-contrast`.

## Project Structure

```text
Bodyline-GYM/
├── index.html          # Semantic single-page structure and interactive overlays
├── style.css           # Adaptive Dark/Light design system, glass materials, typography
├── script.js           # Spring physics engine, gestures, live hours, calculator
├── images/
│   ├── gallery-1.jpg   # Facility photos
│   ├── gallery-2.png
│   ├── gallery-3.png
│   ├── gallery-4.jpg
│   └── trainer.png     # Head Coach Mo. Javed portrait
└── README.md
```

## Local Development

No build step or package manager is required.

```bash
git clone <repository-url>
cd Bodyline-GYM
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Gym Information

- **Address**: 76/4A, Stanley Road, Kamla Nagar, Civil Lines, Prayagraj, Uttar Pradesh 211002
- **Hours**: Monday – Saturday · 5:00 AM – 10:00 AM & 5:00 PM – 9:00 PM (Closed Sunday)
- **Head Coach**: Mo. Javed (`09838070671`)
- **Membership**: ₹1000 / Month
- **Google Maps**: https://maps.app.goo.gl/Tu9M4Az1aCvA33Bc8
