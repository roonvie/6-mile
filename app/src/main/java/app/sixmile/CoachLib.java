package app.sixmile;

/** JNI bridge to llama.cpp (see app/src/main/cpp). Only arm64 phones load it. */
final class CoachLib {
    interface Sink {
        /** Receives text as it is generated. Return false to stop. */
        boolean token(String piece);
    }

    static final boolean AVAILABLE;

    static {
        boolean ok = false;
        try {
            System.loadLibrary("coach");
            ok = true;
        } catch (Throwable ignored) {
        }
        AVAILABLE = ok;
    }

    static native long load(String path, int nCtx, int threads);

    static native void free(long handle);

    static native int generate(long handle, String prompt, int maxTokens, float temp, Sink sink);

    private CoachLib() {
    }
}
