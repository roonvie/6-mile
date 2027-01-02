<p align="center">
  <img src="docs/hero.webp" width="100%" alt="6 Mile: record your runs, follow a training plan, and turn your year into story videos">
</p>

<p align="center">
  <a href="https://github.com/roonvie/6-mile/releases/latest"><b>Download the APK</b></a>
  &nbsp;·&nbsp; <a href="#load-your-own-history">Load your history</a>
  &nbsp;·&nbsp; <a href="PRIVACY.md">Privacy</a>
  &nbsp;·&nbsp; Android 10 and up
</p>

6 Mile is a running app that keeps everything on your phone. Record with GPS, or load the data export from your free Strava account, and it builds the rest: your weeks, your records, a training plan and videos worth posting.

## Post any activity

<p align="center">
  <img src="docs/route.webp" width="260" alt="An activity video: the route draws itself, then the distance counts up">
  <img src="docs/card-track.webp" width="260" alt="The same run drawn as laps of a 400 metre track">
  <img src="docs/card-forest.webp" width="260" alt="The route card in forest green">
</p>

Tap the three dots on an activity to make a vertical video or photo of it, then save it or send it to Instagram.

- **Route** draws the path you ran. It needs GPS, so a recording or a GPX file.
- **Track** turns the distance into laps of a 400 m track.
- **Your photo** puts the numbers over a picture you choose.
- Six colours to pick from.

## Your week, and everything before it

<p align="center">
  <img src="docs/screens.webp" width="100%" alt="Four screens: this week, all time by week, the story tab and a training plan">
</p>

**Home** opens on this week's distance, time and climb, with your weekly streak one swipe away. Below it are this week's activities, then everything older, grouped week by week.

**Record** tracks a run, walk, ride or hike, even with the screen off, with play, pause and skip for your music app.

**You** holds the story videos, the coach, personal records, goals, gear mileage with replacement warnings, and a training calendar.

## Your year as a story

<p align="center">
  <img src="docs/stories.webp" width="100%" alt="Story slides: front page, distance, top sport and the summary card">
</p>

A yearly recap of up to 19 animated slides, and the same for any single month: days on the move, distance, top sport, longest efforts, streak, the hour you usually start, fitness curve, heart rate zones, climbing, gear, your persona and a summary card.

Post one slide, or choose the ones you like and save them as a single video of about a minute.

## Coach

Choose a goal (run faster, run longer or raise VO2 max), how many days you can train and for how long. Paces come from your recent runs using Daniels' VDOT formulas. Weekly distance rises gently, every fourth week is lighter, and the plan adjusts to what you actually ran. It also gives calorie and nutrient targets for each kind of day.

**Ask** is a small language model (SmolLM2 360M, a 271 MB download) that answers training and food questions from built-in notes, on the phone. The plan works without it. This is general fitness guidance, not medical advice.

## Install

1. Open [Releases](https://github.com/roonvie/6-mile/releases/latest) on your phone and download `SixMile.apk`.
2. Open the file. Allow installs from your browser if Android asks.
3. If Play Protect says the app is unknown, choose **Install anyway**.

## Load your own history

1. On strava.com open Settings, My Account, Download or Delete Your Account, then **Request Your Archive**.
2. Download the zip from the email Strava sends you.
3. In 6 Mile tap **+**, then **Load my Strava export**, and pick the zip. A plain `activities.csv` works too.

## Your data

There is no account, no ads and no analytics. The app goes online for two things only: OpenStreetMap map tiles, which you can switch off, and the one-time model download from Hugging Face. [PRIVACY.md](PRIVACY.md) has the details.

## Build it yourself

The interface is a single HTML page in a WebView, drawn and animated on canvas. Java handles GPS, video encoding, files and the model, which runs on llama.cpp.

```
git clone --depth 1 --branch b5900 https://github.com/ggml-org/llama.cpp app/src/main/cpp/llama.cpp
gradle assembleDebug
```

You need JDK 17, Android SDK 36, the NDK and CMake. The app is built for 64-bit ARM phones. The page script is generated from `web-src/`, so edit there and run `python3 web-src/assemble.py`. Every push to `main` builds the APK and publishes a release.

The APK is signed with the debug key in `app/debug.keystore`, so new builds install over old ones. [PLAY_STORE.md](PLAY_STORE.md) covers the steps for Google Play.

---

<sub>Screenshots use made-up example data. 6 Mile is an independent app, not affiliated with or endorsed by Strava or Instagram. Fonts: Schibsted Grotesk and Hanken Grotesk (OFL). Map data © OpenStreetMap contributors.</sub>
