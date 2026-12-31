<p align="center">
  <img src="docs/icon.png" width="112" alt="6 Mile app icon: six running-track lanes" />
</p>

<h1 align="center">6 Mile</h1>

<p align="center">
  Your Strava year as story videos.<br>
  A yearly recap and a recap for every month, made on your phone from your own Strava export.
</p>

<p align="center">
  <img alt="Android 10 and up" src="https://img.shields.io/badge/Android-10%2B-2338F2?style=flat-square">
  <img alt="Internet for maps and one model download" src="https://img.shields.io/badge/internet-maps%20%2B%20model%20download-0D1538?style=flat-square">
  <img alt="Plain HTML, CSS and JavaScript inside a WebView" src="https://img.shields.io/badge/built%20with-WebView%20%2B%20Canvas-0D1538?style=flat-square">
</p>

<p align="center">
  <img src="docs/slides.png" alt="Six example story slides: front page, days active, distance, longest streak, persona and summary card" />
</p>

<sub>Slides above use generated example data, not a real athlete.</sub>

## The app

Three tabs:

- **Home** shows this week (distance, time, activities, climb), swipes across to your weekly streak, and lists this week's activities. **+** records, imports a GPX file or loads an export. The bell holds gear warnings and weekly goal progress.
- **Record** tracks a run, walk, ride or hike with GPS, even with the screen off. It also has play, pause and skip buttons for your music app, and can import a GPX file.
- **You** holds everything else:
  - **Story** is the recap: yearly and monthly story slides, exported as video.
  - **Coach** builds a training plan from your own runs. Pick a goal (run faster, run longer, raise VO2 max), how many days you can train and how long the plan should be. Paces come from your recent runs with the Daniels VDOT formulas. Weekly distance rises gently, every fourth week is lighter, and the plan re-checks itself each week against what you actually ran. **Eat** gives calorie, protein, carb and fat targets for each day type, plus fuelling around each run. **Ask** is a small language model you download once (SmolLM2 360M, 271 MB). It answers from about 330 short notes on training and nutrition, and stays in memory until a minute passes without a question. The plan and eating targets come from code, not from the model, and work without it.
  - **Records, Goals, Gear and Log**: personal records, weekly, monthly and yearly goals, gear mileage with replace-soon warnings, a calendar of the last 26 weeks and every activity.
  - **Settings** (top right): load, change or unload the Strava export, download or delete the coach model, import a GPX file, units and the street map.

Recorded activities join your Strava export in the recap. Routes are drawn on an OpenStreetMap street map, live while recording and on each saved activity. The map needs mobile data or Wi-Fi and falls back to a plain line when offline. You can switch it off under You, Settings. Map data © OpenStreetMap contributors.
**Send to Strava** saves a GPX file and hands it to the Strava app. It does not use the Strava API, which needs a subscription.

## What it makes

A front page that says Yearly Activity Wrapped, then up to seventeen 1080 by 1920 story slides that move, and the same set for any single month. Slides only appear when your export has the data for them:

- A front page with your year, activities, distance and hours
- Days you showed up, as a grid of the whole year
- Total distance, shown as a road marked in marathons
- Total time, shown in full days
- Your sports ranked by distance, so your top sport is the one you covered the most ground in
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

Every slide card has a **Post** button that sends it straight to Instagram as a video. Open a slide to watch it or to **save** it first.

<p align="center">
  <img src="docs/app.png" width="300" alt="The 6 Mile home screen with year and month pickers" />
</p>

## Use it

1. On strava.com open Settings, My Account, Download or Delete Your Account, then Request Your Archive.
2. Strava emails you a zip within a few minutes. Download it on your phone.
3. Open 6 Mile, tap **Load my Strava export** and pick the zip. `activities.csv` works too.
4. Choose a year or month, then tap **Post** on any slide, or open a slide and tap **Save video** or **Share to Instagram**.

Works with a free Strava account. Nothing is uploaded: the app reads the file on the phone. Its only internet use is loading map tiles from OpenStreetMap and, if you choose, downloading the coach model once from Hugging Face. The app keeps a private copy of your activities, so they are still there next time you open it. Load a new export to replace them, or clear the app's storage in Android settings.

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

Clone llama.cpp into the native folder first: `git clone --depth 1 --branch b5900 https://github.com/ggml-org/llama.cpp app/src/main/cpp/llama.cpp`. Then open the folder in Android Studio and run the `app` configuration, or run `gradle assembleDebug` with JDK 17, the Android SDK 34, the NDK and CMake. The coach only runs on 64-bit ARM phones, so the app is built for arm64-v8a.

## Video

Every slide is a five second clip at 30 frames per second. Numbers count up, track lanes draw themselves in, bars grow, and the background drifts. Tap a slide to watch it, then:

- **Year on year** slide compares your year with the year before, using only the months both years cover.
- **Trophy case** slide shows a badge for every challenge you finished in the period. It reads `global_challenges.csv` from your export zip. The badges are original designs drawn by the app, one colour per month. The app is not affiliated with Strava.
- **Post** on any slide card renders that slide as a 30 fps MP4 and opens Instagram straight away, no need to open the slide first
- **Save video** writes an MP4 to Movies/SixMile
- **Share to Instagram** saves it and opens Instagram (or the share sheet if Instagram is not installed)
- **Save the full story video** under You, Story joins every slide into one reel of about 70 seconds at the full 1080 by 1920
- **In video / Left out** on each slide card chooses which slides go into the reel. The page shows the slide count and running time, and remembers the choice.
- While the reel is made, the button fills as a progress bar, the line below shows the time left, and the screen stays on.

The page draws each frame on a canvas and hands it to the app, which encodes H.264 with the phone's own encoder. Nothing is uploaded.

## Design

The story format follows the Echo Music Wrapped stories: the 6 Mile logo on the first and last slide only, a small dash-and-caps line above each headline, one huge figure that counts up, and a single hero animation per slide. Each slide has its own colour world (violet, ember, forest, wine, ocean, orchid) made from a three stop gradient with two bright glows in the corners, a little grain so the gradient does not band in the video, and a quiet layer behind it that matches the world: track lanes, bokeh, waves or ripples.

Type is Schibsted Grotesk for figures and Hanken Grotesk for everything smaller, left aligned on one edge. Apple's typeface can't be bundled, so these are the closest open grotesques that aren't Inter.

Every text colour is checked against the brightest pixel the moving background reaches: 4.5:1 or better for white and for the tinted secondary text.

## Ideas

- Fastest 5K and 10K from the recorded routes
- Weekly goals and a progress slide
