package app.sixmile;

import android.location.Location;
import android.os.SystemClock;

import java.util.ArrayList;

/** Shared state of the activity being recorded. RecorderService feeds it GPS fixes, the page reads it through the bridge. */
final class Recorder {
    static final Object L = new Object();
    static final int IDLE = 0, REC = 1, PAUSE = 2;

    private static int state = IDLE;
    private static String type = "Run";
    private static long startWall, startElapsed, pausedTotal, pauseStart;
    private static double dist, gain, spd;
    private static final ArrayList<double[]> pts = new ArrayList<>();

    private static boolean hasLast, newSeg;
    private static double lastLat, lastLon;
    private static long lastFixMs;      // elapsedRealtime of the last accepted fix
    private static int rejects;

    private static long lastSeenAt;     // elapsedRealtime when any fix arrived
    private static float lastAcc = -1;
    private static double curLat, curLon;

    private static final double[] eleBuf = new double[5];
    private static int eleN, eleI;
    private static boolean hasRef;
    private static double ref, lastEle;

    private Recorder() { }

    static boolean begin(String t) {
        synchronized (L) {
            if (state != IDLE) return false;
            resetLocked();
            String c = t == null ? "" : t.replaceAll("[^A-Za-z0-9 _-]", "");
            type = c.isEmpty() ? "Run" : c;
            startWall = System.currentTimeMillis();
            startElapsed = SystemClock.elapsedRealtime();
            state = REC;
            return true;
        }
    }

    static boolean active() {
        synchronized (L) { return state != IDLE; }
    }

    static void reset() {
        synchronized (L) { resetLocked(); }
    }

    private static void resetLocked() {
        state = IDLE;
        startWall = 0; startElapsed = 0; pausedTotal = 0; pauseStart = 0;
        dist = 0; gain = 0; spd = 0;
        pts.clear();
        hasLast = false; newSeg = false; lastLat = 0; lastLon = 0; lastFixMs = 0; rejects = 0;
        lastSeenAt = 0; lastAcc = -1; curLat = 0; curLon = 0;
        eleN = 0; eleI = 0; hasRef = false; ref = 0; lastEle = 0;
    }

    static void pause() {
        synchronized (L) {
            if (state != REC) return;
            state = PAUSE;
            pauseStart = SystemClock.elapsedRealtime();
            spd = 0;
        }
    }

    static void resume() {
        synchronized (L) {
            if (state != PAUSE) return;
            pausedTotal += SystemClock.elapsedRealtime() - pauseStart;
            state = REC;
            newSeg = true;   // the first fix after a pause starts a new segment: no distance is added across the gap
            rejects = 0;
        }
    }

    private static long elapsedMs(long now) {
        long e = now - startElapsed - pausedTotal;
        if (state == PAUSE) e -= now - pauseStart;
        return Math.max(0, e);
    }

    static double haversine(double la1, double lo1, double la2, double lo2) {
        double r = 6371008.8;
        double p1 = Math.toRadians(la1), p2 = Math.toRadians(la2);
        double dp = p2 - p1, dl = Math.toRadians(lo2 - lo1);
        double a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * r * Math.asin(Math.min(1.0, Math.sqrt(a)));
    }

    static void onFix(Location loc) {
        if (loc == null) return;
        synchronized (L) {
            if (state != REC) return;
            long now = SystemClock.elapsedRealtime();
            lastSeenAt = now;
            lastAcc = loc.hasAccuracy() ? loc.getAccuracy() : -1;
            double lat = loc.getLatitude(), lon = loc.getLongitude();
            curLat = lat; curLon = lon;
            if (loc.hasAccuracy() && loc.getAccuracy() > 35f) return;

            long fixMs = loc.getElapsedRealtimeNanos() / 1000000L;
            if (fixMs <= 0) fixMs = now;
            if (loc.hasSpeed()) spd = spd * 0.6 + loc.getSpeed() * 0.4;

            boolean seg = !hasLast || newSeg;
            if (hasLast) {
                double d = haversine(lastLat, lastLon, lat, lon);
                if (d < 3.0) return;
                double dt = (fixMs - lastFixMs) / 1000.0;
                if (!seg && dt > 0 && d / dt > 15.0) {
                    // a jump; after several in a row accept the new place as the truth
                    if (++rejects < 5) return;
                    seg = true;
                }
                if (!seg) dist += d;
                if (!loc.hasSpeed() && dt > 0 && !seg) spd = spd * 0.6 + (d / dt) * 0.4;
            }
            rejects = 0;
            newSeg = false;

            double ele = lastEle;
            if (loc.hasAltitude()) {
                eleBuf[eleI] = loc.getAltitude();
                eleI = (eleI + 1) % eleBuf.length;
                if (eleN < eleBuf.length) eleN++;
                double sum = 0;
                for (int i = 0; i < eleN; i++) sum += eleBuf[i];
                double s = sum / eleN;
                ele = s;
                lastEle = s;
                if (!hasRef) {
                    ref = s; hasRef = true;
                } else if (s - ref >= 2.0) {
                    gain += s - ref;
                    ref = s;
                } else if (s < ref) {
                    ref = s;
                }
            }
            hasLast = true; lastLat = lat; lastLon = lon; lastFixMs = fixMs;
            pts.add(new double[]{lat, lon, ele, elapsedMs(now) / 1000.0});
        }
    }

    private static void num(StringBuilder sb, double v, int dec) {
        if (Double.isNaN(v) || Double.isInfinite(v)) v = 0;
        long p = 1;
        for (int i = 0; i < dec; i++) p *= 10;
        long r = Math.round(Math.abs(v) * p);
        if (v < 0 && r != 0) sb.append('-');
        sb.append(r / p);
        if (dec > 0) {
            sb.append('.');
            String f = Long.toString(r % p);
            for (int i = f.length(); i < dec; i++) sb.append('0');
            sb.append(f);
        }
    }

    /** Last known position, used only to centre the map before the first GPS fix. */
    static void seedPosition(double lat, double lon) {
        synchronized (L) {
            if (lastSeenAt == 0) { curLat = lat; curLon = lon; }
        }
    }

    static String stateJson() {
        synchronized (L) {
            long now = SystemClock.elapsedRealtime();
            StringBuilder sb = new StringBuilder(160);
            sb.append("{\"s\":\"").append(state == REC ? "rec" : state == PAUSE ? "pause" : "idle").append("\",\"el\":");
            num(sb, state == IDLE ? 0 : elapsedMs(now) / 1000.0, 1);
            sb.append(",\"dist\":"); num(sb, dist, 1);
            sb.append(",\"acc\":"); num(sb, lastAcc, 1);
            sb.append(",\"lat\":"); num(sb, curLat, 6);
            sb.append(",\"lon\":"); num(sb, curLon, 6);
            sb.append(",\"spd\":"); num(sb, state == REC ? spd : 0, 2);
            sb.append(",\"n\":").append(pts.size());
            sb.append(",\"fix\":").append(lastSeenAt > 0 && now - lastSeenAt < 10000 ? "true" : "false");
            sb.append('}');
            return sb.toString();
        }
    }

    static String routeJson() {
        synchronized (L) {
            int n = pts.size();
            StringBuilder sb = new StringBuilder(n > 500 ? 12000 : n * 24 + 4);
            sb.append('[');
            int k = Math.min(n, 500);
            for (int i = 0; i < k; i++) {
                int j = k == n ? i : (int) Math.round((double) i * (n - 1) / (k - 1));
                double[] p = pts.get(j);
                if (i > 0) sb.append(',');
                sb.append('['); num(sb, p[0], 6); sb.append(','); num(sb, p[1], 6); sb.append(']');
            }
            sb.append(']');
            return sb.toString();
        }
    }

    /** Ends the recording and returns it as one JSON object, or "" if nothing was recording. Resets to idle. */
    static String finish() {
        synchronized (L) {
            if (state == IDLE) return "";
            long now = SystemClock.elapsedRealtime();
            StringBuilder sb = new StringBuilder(pts.size() * 44 + 200);
            sb.append("{\"id\":\"r").append(startWall).append("\",\"type\":\"").append(type).append("\",\"start\":").append(startWall);
            sb.append(",\"el\":"); num(sb, elapsedMs(now) / 1000.0, 1);
            sb.append(",\"dist\":"); num(sb, dist, 1);
            sb.append(",\"gain\":"); num(sb, gain, 1);
            sb.append(",\"pts\":[");
            for (int i = 0; i < pts.size(); i++) {
                double[] p = pts.get(i);
                if (i > 0) sb.append(',');
                sb.append('['); num(sb, p[0], 6); sb.append(','); num(sb, p[1], 6); sb.append(',');
                num(sb, p[2], 1); sb.append(','); num(sb, p[3], 1); sb.append(']');
            }
            sb.append("]}");
            resetLocked();
            return sb.toString();
        }
    }

    /** One line for the notification: time and distance. */
    static String summary() {
        synchronized (L) {
            if (state == IDLE) return "";
            long s = elapsedMs(SystemClock.elapsedRealtime()) / 1000;
            StringBuilder sb = new StringBuilder();
            if (state == PAUSE) sb.append("Paused, ");
            long h = s / 3600, m = (s % 3600) / 60, sec = s % 60;
            if (h > 0) sb.append(h).append(':').append(m < 10 ? "0" : "");
            sb.append(m).append(':').append(sec < 10 ? "0" : "").append(sec);
            sb.append("  \u00b7  ");
            num(sb, dist / 1000.0, 2);
            sb.append(" km");
            return sb.toString();
        }
    }
}
