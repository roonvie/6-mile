# 6 Mile: handoff for the next agent

Read this whole file before touching anything. It is written for an agent with no memory of the earlier work.

## 1. What this is

**6 Mile** is a personal "Strava Wrapped" app for Android, owned by GitHub user **roonvie** (repo `roonvie/6-mile`, branch `main`, public).

It reads the owner's own **Strava data export zip** (the Strava API is subscriber-only, so there is no API use anywhere) and turns it into animated 1080x1920 story slides. Each slide can be saved or posted to Instagram as an MP4. Yearly and monthly recaps are supported. Everything runs on the phone. The app has **no INTERNET permission**.

The app is a thin native Android shell (one `MainActivity`) around a **WebView** that loads one bundled HTML file. The slides are drawn on `<canvas>` in JavaScript. Video encoding happens natively through MediaCodec.

The owner wants it to look hand-made and not "AI / vibe-coded". Their reference is the Echo Music "Wrapped" story format: gradient-mesh backgrounds, glows, a dash-and-caps eyebrow, a huge counting number, one hero animation per slide. Only the format and motion approach were copied. No Echo code or logo is used (Echo is GPL).

## 2. How to work with this owner

- Plain, short replies. They read on a phone. Lead with the outcome, then what is untested.
- They are on the **free Claude plan**: no scheduled tasks, browser control or computer control.
- Timezone Asia/Kolkata. Their messages are often one line ("Continue", "Go", "W really cool"). Act on the most reasonable reading and say which reading you took.
- Show visual changes before building them into the app when they ask for a preview (they did for the Trophy case). Send MP4s or PNGs, not descriptions.
- **Never rewrite git history, force-push, or delete releases or repos without an explicit "yes" from the owner.** Two such actions are pending, see section 11. Ask again and wait.
- Normal pushes of app updates to `main` are the established workflow.
- Standing preference: reel/story videos about 1 to 1.2 minutes with a strong hook. The full reel is about 71 s.
- Commit trailers (end every commit message with these two lines):
  ```
  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_0129AtCdNp4kZHJ4nJErsceT
  ```
  Use your own session's attribution if you are given a different one.

## 3. Repository map

```
app/                                  Android module
  build.gradle                        versionCode/versionName, SDK 36, upload-key signing from env vars
  debug.keystore                      committed on purpose so sideload installs update in place (applicationId app.sixmile)
  src/main/java/app/sixmile/MainActivity.java   the whole native side (picker, saved copy, video encoder, share)
  src/main/AndroidManifest.xml
  src/main/res/                       theme, colours (bg), launcher icon (track lanes, lane 3 yellow)
  src/main/assets/www/index.html      GENERATED page: CSS + markup + one big <script>. Do not hand-edit the script.
  src/main/assets/www/fonts/*.woff2   bundled fonts (no network)
web-src/                              SOURCE OF TRUTH for the script inside index.html
  core.js  lib.js  slides.js  ui.js   joined in that order by assemble.py
  assemble.py                         python3 web-src/assemble.py   (rewrites only the <script> in index.html)
  tests/                              Playwright test scripts, see section 9
.github/workflows/build.yml           CI: build APK, build release bundle, publish a GitHub release
PRIVACY.md  PLAY_STORE.md  README.md  HANDOFF.md
docs/app.png                          README screenshot
```

Important: **edit `web-src/*.js`, then run `python3 web-src/assemble.py`, then commit both.** CSS and HTML markup are edited directly in `index.html` (outside the script). `assemble.py` only replaces the last `<script>...</script>` block, so those edits survive.

## 4. Data flow

1. The user taps the picker. `MainActivity.pickExport()` opens the system file picker.
2. `readExport(uri)` streams the zip with `ZipInputStream` and extracts **`activities.csv`** and **`global_challenges.csv`** (stops once both are found; the second is optional). A plain `.csv` is also accepted.
3. The bytes are saved to the app's private `filesDir` (`activities.csv`, `challenges.csv`) so the recap survives restarts until the user replaces the zip. A new zip without a challenges file deletes the old challenges copy.
4. They are sent to JS in 300 KB base64 chunks through `window.__nx` (activities) and `window.__nc` (challenges), then `window.onNativeExport(name, fromSaved)` is called.
5. `core.js` parses: a custom CSV parser; `activities.csv` has **duplicate headers** (use the last Distance and Elapsed Time columns); dates are UTC and converted to local time; `toChal()` reads `global_challenges.csv` (`Join Date, Name, Completed`).
6. `ui.js` `render()` builds the data object `D` for the chosen year or month and sport filter, calls `buildSlides(D)`, draws each slide once to a still for the card grid, and plays it live in the viewer.

Sample data (`sampleActs()`) is shown until a real file is loaded. Screenshots and store listings must use this sample data, never the owner's real activities.

## 5. Slide system (web-src)

- Canvas is **1080x1920**. Layout constants: left edge `LX=88`, right `RX=W-88`, content width `CW=904`. Instagram safe zone is roughly y 250 to 1670.
- **No progress bar is baked in** (Instagram draws its own). In `paint()` every slide except the cover is drawn with `translate(0,-60)` so content sits higher.
- `slides.js`: `frame()` draws the background, the cover-only brand row and the footer. `buildSlides(D)` returns the slide list. Current order: cover, days, distance, time, sports (ranked by **distance**, falls back to time), top5, months/compare/weeks, streak, rhythm (24 h clock), fitness, effort, hr, climb, highlights, **trophies**, gear, persona, summary ("Your year, in one card"). Slides whose data is missing are skipped.
- `EBS` maps slide id to its eyebrow text. `head(c,th,figure,line,sub,opts)` draws eyebrow, counting figure, accent line and sub line, and returns the free art band `{y0,y1}`. `opts.base` and `opts.size` move and size the figure.
- **Backgrounds** (`bgWorld` in `lib.js`): 3-stop vertical gradient, two drifting corner glows, a decor layer (lanes, bokeh, waves, ripples), a foot vignette and film grain (stops H.264 banding). Six worlds: `dusk` (cover and summary) and `ember, forest, wine, ocean, orchid` cycling on the middle slides, never the same twice in a row.
- **Contrast is tested**: white text must have at least 4.5:1 and the tinted `mute` text at least 4.5:1 against the 99.5th percentile pixel luminance over y 400 to 1620 across 0 to 5 s. `tests/t_contrast.js` checks this. Re-run it after touching colours or glows.
- **Animation engine** (`lib.js`): global `AN={on,t,k,d,hold,dur}`, easing `ez`, `cl01`, `rv()` (reveal order counter), `gr(i,delay,dur,step)` (0 to 1 growth), `T()` (animated text), `tile()`, `dot()`, `vbars()`. When `AN.on` is false everything draws in its **final state**, which is how stills and thumbnails are made. `paint(c,i,t)` in `ui.js` sets `AN`, draws, then resets it.
- Fonts: **Schibsted Grotesk** (700/800) for display and figures (`DISP`), **Hanken Grotesk** (400 to 700) for text (`SANS`). Both are OFL. Not Inter, not serif (the owner rejected serif; Apple's SF cannot be bundled).
- **Trophy case slide**: one original badge per completed challenge in the period (`drawBadge()` in `lib.js`, label and caption from `chalInfo(name)` in `core.js`, colour from the join month). Circles for runs, hexagons for days, minutes and steps. **No Strava or partner artwork is allowed**, see section 11.

## 6. Video export

- JS `exportVideo(list,o)` (`ui.js`) renders each frame on an offscreen canvas (`getContext('2d',{alpha:false})`), `toDataURL('image/jpeg',q)`, then `Android.videoBegin(w,h,fps,name)`, many `Android.videoFrame(b64)`, then `Android.videoEnd(mode)` (`videoAbort()` on error). Constants: `CLIP_DUR=5,CLIP_FPS=30`, `REEL_DUR=4.2,REEL_FPS=30`.
- Single slides export at 1080x1920. The full story reel is also **1080x1920** (about 2140 frames, 71 s) and is slow on a phone.
- Java: `videoBegin` sets up a MediaCodec H.264 surface encoder (16 Mbps at 1000 px wide or more) and a MediaMuxer into the cache dir. `videoFrame` puts the frame on a short queue (capacity 3) that a worker thread decodes (reusing one Bitmap), draws to the encoder surface and drains. `videoEnd` waits for the queue, signals EOS, copies the file to `Movies/SixMile` via MediaStore, and for mode `share` opens an `ACTION_SEND video/mp4` intent aimed at `com.instagram.android` with a chooser fallback. Presentation timestamps are forced to `index/fps`.
- UI: each slide card has a yellow **Post** button (render that slide, share to Instagram), the viewer has Save video and Share to Instagram, and there is "Save the full story video". `lock()` disables all of them while one render runs.

## 7. Android specifics

- `compileSdk`/`targetSdk` **36**, `minSdk` 29, AGP 8.11.1, Gradle 8.14.3 (CI), JDK 17.
- Edge-to-edge is enforced from Android 15, so `MainActivity` applies window insets (system bars, cutout, keyboard) as padding on the WebView. The window background colour (`@color/bg`, day and night) shows behind the bars.
- Targeting 36 means `onBackPressed()` is not called. Back is handled by an `OnBackInvokedCallback` (API 33+), with `onBackPressed()` kept for older versions. Both call `handleBack()`, which closes the viewer first, otherwise finishes.
- Canvas taint: images loaded from `file://` would taint the canvas and make `toDataURL` throw. Keep any image assets as data URIs inside the script (the old badge images were done that way).

## 8. Build, release, signing

- Every push to `main` runs `.github/workflows/build.yml`: `gradle assembleDebug` then `bundleRelease`, then `gh release create "v1.<run_number>" SixMile.apk --title "6-Mile v1.<run_number>"`.
- **The release tag is automatic** (`v1.<github.run_number>`), so it can differ from `versionName` in `app/build.gradle`. Keep `versionCode` and `versionName` rising by hand on each release. Current: versionCode 12, versionName "1.11", release v1.11.
- The repo needs Settings > Actions > General > Workflow permissions = **Read and write**.
- Verify a push with:
  ```
  gh api repos/roonvie/6-mile/actions/runs --jq '.workflow_runs[0]|{status,conclusion,sha:.head_sha[:7]}'
  gh api repos/roonvie/6-mile/releases --jq '.[0]|{tag:.tag_name,name:.name,assets:[.assets[]|.name]}'
  ```
  A build takes about 80 to 150 s.
- The sideload APK is signed with the committed **debug key**. That is deliberate (updates install over the old build) and must never be used for Play.
- Play: the release bundle is signed from environment variables `UPLOAD_KEYSTORE`, `UPLOAD_STORE_PASSWORD`, `UPLOAD_KEY_ALIAS`, `UPLOAD_KEY_PASSWORD`, supplied in CI from the repo secrets `UPLOAD_KEYSTORE_B64`, `UPLOAD_STORE_PASSWORD`, `UPLOAD_KEY_ALIAS`, `UPLOAD_KEY_PASSWORD`. Without the secrets CI builds the bundle with a throwaway key as a compile check and discards it. **The owner has not created the upload key yet.** `PLAY_STORE.md` has the steps.
- The Android SDK and Maven cannot be reached from the Claude sandbox, so **an APK cannot be built there**. CI is the only compile check. Java syntax can be sanity-checked with `javac -proc:none` (only missing Android classes should be reported).

## 9. Testing (browser only)

Tests are Playwright scripts in `web-src/tests/`, run from that folder with an `out/` directory next to them. They load the real `index.html` and replace `window.Android` with a stub.

| Script | Checks |
|---|---|
| `run.js dark|light` | all slides render for the year and a month, no console errors, no horizontal overflow, writes PNGs |
| `t_saved.js` | saved-zip flow (`hasSaved`, `loadSaved`, `onNativeExport`) |
| `t_post.js` | the per-slide Post button: progress text, other buttons disabled, `videoEnd('share')` |
| `t_video.js <slides> [reel]` | fake `Android.video*` dumps JPEG frames, then use ffmpeg to make an MP4 |
| `t_contrast.js` | text contrast on every background world |
| `t_view.js`, `t_deck.js` | viewer and card-grid screenshots |

Test hook: `window.__sm = {TH,bgWorld,AN,W,H,ids(),setChal(csvText)}`. For a native-flow test, the stub sets `window.__nx` and `window.__nc` (base64) and calls `window.onNativeExport('activities.csv',true)`.

Never commit the owner's real zip or CSVs. Test with `sampleActs()` or synthetic CSVs.

**Not tested on a real device** (nothing here can run on Android): MediaCodec encoding, Instagram hand-off, the full-reel render time at 1080x1920, saved-zip persistence, reading `global_challenges.csv` from a real zip, and the edge-to-edge and back-callback changes. Ask the owner to try Post on one slide first after any change to the video or Java code.

## 10. How to add or change a slide

1. In `slides.js` `buildSlides(D)`, push `{id,draw:(c,th)=>{...}}`. Use `head()` for the title block and draw into the returned band. Use `gr()` and `T()` for motion so the `AN.on=false` still shows the final state.
2. Add its eyebrow to `EBS`.
3. If it needs new data, add it to `D` in `render()` (`ui.js`) and parse it in `core.js`.
4. `python3 web-src/assemble.py`, run `run.js dark`, `run.js light`, `t_contrast.js` and look at the PNGs and a video of the slide.
5. Bump the version in `app/build.gradle`, update `README.md` if it is user-visible, commit with the trailers, push, wait for CI.

Rules the owner has stated: left-align text, one icon set, short one-line titles, equal spacing, human-readable dates, real names not codes, one card style. The Echo-style gradients, eyebrow line and big figure override the earlier "no gradients, no kicker" rule. Logo and brand row only on the cover and summary, not on every slide.

## 11. Open items and risks

1. **Third-party artwork in git history (needs an explicit yes).** Commit `8cf71f3` (v1.10) and the **v1.10 GitHub release APK** contain Strava challenge badge images (with Runna, Brooks and Bandit logos) cropped from the owner's screenshots. Current `main` has none. Before the app goes on Google Play, the owner should delete the v1.10 release and rewrite history to remove them. Do not do either until they say yes.
2. **Contributor list (needs an explicit yes).** The owner asked to be listed as a contributor and for "Claude" to be removed. That needs a history rewrite plus force-push (rewrite author and trailers). Still unconfirmed. Ask once and wait.
3. **Google Play.** Not submitted. Remaining steps are in `PLAY_STORE.md`: create the upload key and secrets, create the Play Console app, closed test with 12 testers for 14 days (new personal account), Data safety form (collects nothing), privacy policy URL (`PRIVACY.md`), store listing with sample-data screenshots and the wording "Works with your Strava data export. Not affiliated with Strava". Do not use the Strava name in the app name or any Strava logo. Policy pages for the Data safety form and bundle rules could not be opened during the last session, so re-check them.
4. Play and sideload builds use different signing keys, so they cannot update each other.
5. The Trophy case month comes from the challenge **join date** (the zip has no finish date), so a challenge joined late in a month can show under that month.
6. A very large zip takes longer to load now, because the reader keeps scanning until it finds the challenges file (it sits before the large media folder in the file list).
7. The owner's old `demo` repo was to be deleted by them. The earlier HTML artifact was deleted at their request.

## 12. Gotchas learned the hard way

- `ctx.lineCap='round'` draws a dot for a zero-length dash. Guard dashed progress drawing with `if(progress>.004)`.
- `poly(c,pts)` takes the canvas first. Calling `poly(pts)` silently throws and blanks every slide.
- Python patch scripts that use `assert` abort completely on the first miss, so check the file before assuming a patch applied.
- If a slide throws during render the Playwright wait times out with no hint. Capture `pageerror` and console errors (see `run.js`).
- JPEG frames over the JS bridge are synchronous, which is the backpressure that keeps memory flat. Keep the Java queue small.
- Strava CSV exports vary: check headers by name, not position, and handle missing columns (heart rate, elevation, gear).
- When changing `index.html` CSS, keep the `.slide .post` button rules, the safe-area padding and the `prefers-color-scheme` handling.
