<p align="center">
  <img src="docs/icon.png" width="112" alt="6 Mile app icon: six running-track lanes" />
</p>

<h1 align="center">6 Mile</h1>

<p align="center">
  Your Strava year as story slides.<br>
  A yearly recap and a recap for every month, made on your phone from your own Strava export.
</p>

<p align="center">
  <img alt="Android 10 and up" src="https://img.shields.io/badge/Android-10%2B-2338F2?style=flat-square">
  <img alt="No internet permission" src="https://img.shields.io/badge/internet%20permission-none-0D1538?style=flat-square">
  <img alt="Plain HTML, CSS and JavaScript inside a WebView" src="https://img.shields.io/badge/built%20with-WebView%20%2B%20Canvas-0D1538?style=flat-square">
</p>

<p align="center">
  <img src="docs/slides.png" alt="Six example story slides: front page, days active, distance, longest streak, persona and summary card" />
</p>

<sub>Slides above use generated example data, not a real athlete.</sub>

## What it makes

A front page that says Yearly Activity Wrapped, then up to seventeen 1080 by 1920 slides, and the same set for any single month. Slides only appear when your export has the data for them:

- A front page with your year, activities, distance and hours
- Days you showed up, as a grid of the whole year
- Total distance, shown as a road marked in marathons
- Total time, shown in full days
- Your sports ranked by time
- Your five longest efforts
- Your biggest month, or a comparison with the month before
- Your longest streak, day by day
- The hour and weekday you move most, with the hours of the day as a histogram
- A fitness and fatigue curve, estimated from your activity load
- Relative Effort totals and your toughest efforts
- Heart rate zones, estimated from average heart rate
- Climbing, measured in Everests
- Highlights: longest, fastest, biggest day
- Your most used gear
- A persona, like Dawn Patroller or Streak Machine
- A summary card to post on its own

Open any slide to **save** it to your photos or **share** it straight to Instagram.

<p align="center">
  <img src="docs/app.png" width="300" alt="The 6 Mile home screen with year and month pickers" />
</p>

## Use it

1. On strava.com open Settings, My Account, Download or Delete Your Account, then Request Your Archive.
2. Strava emails you a zip within a few minutes. Download it on your phone.
3. Open 6 Mile, tap **Load my Strava export** and pick the zip. `activities.csv` works too.
4. Choose a year or month, open a slide, then tap **Save** or **Share to Instagram**.

Works with a free Strava account. Nothing is uploaded: the app has no internet permission and reads the file on the phone. The app keeps a private copy of your activities, so they are still there next time you open it. Load a new export to replace them, or tap **Clear saved data**.

## Install

Every push to `main` builds the app on GitHub.

1. Open **Releases** and download `SixMile.apk` on your phone.
2. Open the file and allow installs from your browser if Android asks.
3. Play Protect may warn that the app is unknown. Choose **Install anyway**.

The APK is signed with the debug key stored in `app/debug.keystore`, so new builds install over old ones.

## How it works

| Part | What it does |
| --- | --- |
| `app/src/main/assets/www/index.html` | The whole interface, the Strava export parser, the statistics and the slide drawing on a canvas |
| `app/src/main/java/app/sixmile/MainActivity.java` | A WebView that picks the export file, reads `activities.csv` out of the zip, keeps a private copy, and saves or shares images |
| `.github/workflows/build.yml` | Builds the APK and attaches it to a release |

The fonts (Hanken Grotesk and Schibsted Grotesk) are bundled, so the app works offline.

## Build it yourself

Open the folder in Android Studio and run the `app` configuration, or run `gradle assembleDebug` with JDK 17 and the Android SDK 34.

## Design

Flat colour and two grotesque typefaces: Schibsted Grotesk for figures and headlines, Hanken Grotesk for everything smaller. Apple's own typeface can't be bundled, so these are the closest open ones that aren't Inter.

Every slide is one colour world (cobalt, navy, teal, ember or crimson, with a light paper slide at the end) and every slide has the same three parts: one big figure, one line saying what it is, one line of context. Text sits on one left edge. The art is made from the subject: six track lanes on the cover, a dot for every day on four lanes, a road with a marker for each marathon, a 24 hour clock, ridges against an Everest line.

Rules the slides follow, taken from the [Impeccable](https://impeccable.style) anti-slop catalog and a list of 18 UI tells:

- no gradients, glow, glass or gradient text
- text is white or a light tint of the slide's own hue, never translucent grey (every pair is 4.5:1 or better)
- one card style, 32px corners, used only where it holds something
- one highlighted item per slide
- long names wrap instead of shrinking away

Colour is split in roughly 60, 30, 10: the world colour, lighter and darker tones of it, and sun yellow as the only accent.

## Ideas

- Fastest 5K and 10K from the recorded routes
- Weekly goals and a progress slide
