# Publishing 6 Mile on Google Play

Checklist, in order. Policies change, so read the linked Google pages before you submit.

## What the code already does
- Targets Android 16 (API 36), which new apps and updates must do from 31 August 2026.
- Builds a release bundle (`.aab`) on every push. It is kept as a private workflow artifact when your upload key is set.
- No internet permission, no data leaves the phone. Location (GPS recording) and the optional Notification access (now-playing) are used on the device only. In the Data safety form, location is processed on the device and not collected or shared; check the form's current wording before you answer.
- No Strava logos, badges or partner logos. Challenge badges are original designs drawn in code.

## One-time: make an upload key (keep it private, never commit it)
```
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 upload.jks
```
In the repo go to Settings > Secrets and variables > Actions and add four secrets:
`UPLOAD_KEYSTORE_B64` (the base64 text), `UPLOAD_STORE_PASSWORD`, `UPLOAD_KEY_ALIAS`, `UPLOAD_KEY_PASSWORD`.
Back up `upload.jks` and the passwords somewhere safe. Enrol in Play App Signing when Play asks.

## Play Console
1. Create the app. Name: 6 Mile. Category: Health and fitness.
2. Upload `SixMile.aab` (workflow run > Artifacts > SixMile-play-bundle).
3. Privacy policy URL: `https://github.com/roonvie/6-mile/blob/main/PRIVACY.md`
4. Data safety: no data collected or shared (location is used on the device only for recordings the person starts). Complete the other App content forms Play lists, including the health apps declaration if it appears.
5. New personal accounts need a closed test with at least 12 testers opted in for 14 days in a row before production access.
6. Store listing: use example data in screenshots, never real activities or Strava screens. In the text write "Works with your Strava data export" and "Not affiliated with Strava". Do not use the Strava name in the app name or the Strava logo anywhere.

## Things to know
- The Play version is signed by Play, the GitHub APK by a debug key. They cannot update each other, so uninstall one before installing the other.
- Remove any release or commit that still contains third-party artwork before you point Play at the repository.


## Extra forms for the Record tab (v1.17 and later)

- **Foreground service permission declaration** (Play Console, App content): the foreground service type is `location`. Core feature: recording the route of an activity the person starts. It shows a notification while it runs and stops when they tap Finish.
- **Location permission declaration:** ACCESS_FINE_LOCATION is used only while recording. Record a short video of tapping Start, the notification, and Finish for the review.
- **Notification listener (optional):** the app declares a NotificationListenerService only so the person can allow reading the playing song. If Play asks, describe it as a media-session reader for the Record screen. It never stores or sends notifications.
- Do not use the Strava name or logo for the Send to Strava button beyond naming the receiving app in plain text.
