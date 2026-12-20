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
  <img alt="No internet permission" src="https://img.shields.io/badge/internet%20permission-none-FF5A36?style=flat-square">
  <img alt="Plain HTML, CSS and JavaScript inside a WebView" src="https://img.shields.io/badge/built%20with-WebView%20%2B%20Canvas-0E1330?style=flat-square">
</p>

<p align="center">
  <img src="docs/slides.png" alt="Six example story slides: cover, distance, sports, longest streak, weekday rhythm, final times" />
</p>

<sub>Slides above use generated example data, not a real athlete.</sub>

## What it makes

Nine 1080 by 1920 slides for a year, and the same set for any single month:

- A cover with the days you moved, plus distance and hours
- Total distance, shown in marathons
- Total time, shown in full days
- Your sports ranked by time
- Your longest streak and a day by day grid
- Your biggest month, or a comparison with the month before
- The weekday and the hour you move most
- Your longest activity, biggest climb and biggest day
- A final times sheet

Open any slide to **save** it to your photos or **share** it straight to Instagram.

<p align="center">
  <img src="docs/app.png" width="300" alt="The 6 Mile home screen with year and month pickers" />
</p>

## Use it

1. On strava.com open Settings, My Account, Download or Delete Your Account, then Request Your Archive.
2. Strava emails you a zip within a few minutes. Download it on your phone.
3. Open 6 Mile, tap **Load my Strava export** and pick the zip. `activities.csv` works too.
4. Choose a year or month, open a slide, then tap **Save** or **Share to Instagram**.

Works with a free Strava account. Nothing is uploaded: the app has no internet permission and reads the file on the phone.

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
| `app/src/main/java/app/sixmile/MainActivity.java` | A WebView that picks the export file, reads `activities.csv` out of the zip, and saves or shares images |
| `.github/workflows/build.yml` | Builds the APK and attaches it to a release |

Slide fonts (Big Shoulders Display, DM Mono, Archivo) are bundled, so the app works offline.

## Build it yourself

Open the folder in Android Studio and run the `app` configuration, or run `gradle assembleDebug` with JDK 17 and the Android SDK 34.

## Ideas

- Fitness and fatigue curve from activity load
- Heart rate zones from the activity files in the archive
- Fastest 5K and 10K from the recorded routes
