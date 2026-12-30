// Minimal JNI wrapper around llama.cpp for the on-device coach.
#include <jni.h>
#include <android/log.h>
#include <string>
#include <vector>
#include <cstdint>
#include <cstring>
#include "llama.h"

#define TAG "SixMileCoach"
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

struct Handle {
    llama_model *model = nullptr;
    llama_context *ctx = nullptr;
    int n_ctx = 2048;
};

static bool g_init = false;

// Length of the longest prefix of s that ends on a complete UTF-8 character.
static size_t utf8_valid_prefix(const std::string &s) {
    size_t n = s.size();
    if (n == 0) return 0;
    size_t i = n;
    int back = 0;
    while (i > 0 && back < 4) {
        unsigned char c = (unsigned char) s[i - 1];
        if ((c & 0xC0) == 0x80) { i--; back++; continue; }
        size_t need = (c >= 0xF0) ? 4 : (c >= 0xE0) ? 3 : (c >= 0xC0) ? 2 : 1;
        size_t have = n - (i - 1);
        return have >= need ? n : i - 1;
    }
    return n;
}

static jstring to_jstring(JNIEnv *env, const std::string &s) {
    // NewStringUTF needs modified UTF-8; replace any stray invalid bytes first.
    std::string clean;
    clean.reserve(s.size());
    for (size_t i = 0; i < s.size();) {
        unsigned char c = (unsigned char) s[i];
        size_t len = c < 0x80 ? 1 : (c >> 5) == 6 ? 2 : (c >> 4) == 14 ? 3 : (c >> 3) == 30 ? 4 : 0;
        bool ok = len > 0 && i + len <= s.size();
        for (size_t k = 1; ok && k < len; k++) ok = ((unsigned char) s[i + k] & 0xC0) == 0x80;
        if (ok && len == 4) ok = false; // 4-byte sequences are not valid modified UTF-8; drop them
        if (ok && c == 0) ok = false;
        if (ok) { clean.append(s, i, len); i += len; } else { i += len ? len : 1; }
    }
    return env->NewStringUTF(clean.c_str());
}

extern "C" JNIEXPORT jlong JNICALL
Java_app_sixmile_CoachLib_load(JNIEnv *env, jclass, jstring jpath, jint nCtx, jint threads) {
    if (!g_init) { llama_backend_init(); g_init = true; }
    const char *path = env->GetStringUTFChars(jpath, nullptr);
    llama_model_params mp = llama_model_default_params();
    mp.use_mmap = true;
    llama_model *model = llama_model_load_from_file(path, mp);
    env->ReleaseStringUTFChars(jpath, path);
    if (!model) { LOGE("model load failed"); return 0; }
    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = nCtx;
    cp.n_batch = 512;
    cp.n_threads = threads;
    cp.n_threads_batch = threads;
    llama_context *ctx = llama_init_from_model(model, cp);
    if (!ctx) { LOGE("context init failed"); llama_model_free(model); return 0; }
    Handle *h = new Handle();
    h->model = model;
    h->ctx = ctx;
    h->n_ctx = nCtx;
    return (jlong) (intptr_t) h;
}

extern "C" JNIEXPORT void JNICALL
Java_app_sixmile_CoachLib_free(JNIEnv *, jclass, jlong handle) {
    Handle *h = (Handle *) (intptr_t) handle;
    if (!h) return;
    if (h->ctx) llama_free(h->ctx);
    if (h->model) llama_model_free(h->model);
    delete h;
}

// Returns the number of generated tokens, -1 on a decode error, -2 if the prompt does not fit.
extern "C" JNIEXPORT jint JNICALL
Java_app_sixmile_CoachLib_generate(JNIEnv *env, jclass, jlong handle, jstring jprompt, jint maxTokens,
                                   jfloat temp, jobject sink) {
    Handle *h = (Handle *) (intptr_t) handle;
    if (!h) return -1;
    jclass sinkCls = env->GetObjectClass(sink);
    jmethodID onToken = env->GetMethodID(sinkCls, "token", "(Ljava/lang/String;)Z");
    if (!onToken) return -1;

    const llama_vocab *vocab = llama_model_get_vocab(h->model);
    const char *p = env->GetStringUTFChars(jprompt, nullptr);
    std::string prompt(p);
    env->ReleaseStringUTFChars(jprompt, p);

    std::vector<llama_token> toks(prompt.size() + 16);
    int n = llama_tokenize(vocab, prompt.c_str(), (int32_t) prompt.size(), toks.data(), (int32_t) toks.size(),
                           false, true);
    if (n < 0) {
        toks.resize(-n);
        n = llama_tokenize(vocab, prompt.c_str(), (int32_t) prompt.size(), toks.data(), (int32_t) toks.size(),
                           false, true);
    }
    if (n <= 0) return -1;
    toks.resize(n);
    if (n + maxTokens + 4 > h->n_ctx) return -2;

    llama_memory_clear(llama_get_memory(h->ctx), true);

    llama_sampler *smpl = llama_sampler_chain_init(llama_sampler_chain_default_params());
    llama_sampler_chain_add(smpl, llama_sampler_init_penalties(96, 1.12f, 0.0f, 0.0f));
    if (temp <= 0.01f) {
        llama_sampler_chain_add(smpl, llama_sampler_init_greedy());
    } else {
        llama_sampler_chain_add(smpl, llama_sampler_init_top_k(40));
        llama_sampler_chain_add(smpl, llama_sampler_init_top_p(0.9f, 1));
        llama_sampler_chain_add(smpl, llama_sampler_init_temp(temp));
        llama_sampler_chain_add(smpl, llama_sampler_init_dist(1234));
    }

    // Feed the prompt in chunks no larger than the batch size.
    const int chunk = 512;
    for (int i = 0; i < n; i += chunk) {
        int len = n - i < chunk ? n - i : chunk;
        llama_batch b = llama_batch_get_one(toks.data() + i, len);
        if (llama_decode(h->ctx, b) != 0) { llama_sampler_free(smpl); return -1; }
    }

    std::string pending;
    int made = 0;
    int rc = 0;
    char buf[256];
    for (; made < maxTokens; made++) {
        llama_token t = llama_sampler_sample(smpl, h->ctx, -1);
        if (llama_vocab_is_eog(vocab, t)) break;
        int len = llama_token_to_piece(vocab, t, buf, sizeof(buf), 0, false);
        if (len > 0) pending.append(buf, len);
        size_t ok = utf8_valid_prefix(pending);
        if (ok > 0) {
            jstring js = to_jstring(env, pending.substr(0, ok));
            pending.erase(0, ok);
            jboolean cont = env->CallBooleanMethod(sink, onToken, js);
            env->DeleteLocalRef(js);
            if (env->ExceptionCheck()) { env->ExceptionClear(); break; }
            if (!cont) break;
        }
        llama_batch b = llama_batch_get_one(&t, 1);
        if (llama_decode(h->ctx, b) != 0) { rc = -1; break; }
    }
    llama_sampler_free(smpl);
    return rc < 0 ? rc : made;
}
