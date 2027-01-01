#!/usr/bin/env bash
# Lets the musl build of OpenTUI load on Android (Termux, arm64).
# bun install runs this script with --if-android. Manual runs skip the check.
set -euo pipefail

if [ "${1:-}" = "--if-android" ]; then
  if [ -z "${TERMUX_VERSION:-}" ] && [ "${PREFIX:-}" != "/data/data/com.termux/files/usr" ] && [ "$(uname -o 2>/dev/null)" != "Android" ]; then
    exit 0
  fi
fi

root=$(cd "$(dirname "$0")/.." && pwd)
dir=$(echo "$root"/node_modules/.bun/@opentui+core-linux-arm64-musl@*/node_modules/@opentui/core-linux-arm64-musl)
cd "$dir" || { echo "musl package not installed: run bun install first"; exit 1; }

# a library without our shim is a fresh one: keep it as the original
if ! grep -q libbionic_shim libopentui.so; then cp libopentui.so libopentui.so.orig; fi

llvm-nm -D --undefined-only libopentui.so.orig | awk '$(NF-1)=="U"{print $NF}' | sed 's/@.*//' | sort -u > need.txt
for f in /system/lib64/libc.so /system/lib64/libm.so /system/lib64/libdl.so; do
  llvm-nm -D --defined-only "$f"
done | awk '{print $NF}' | sed 's/@.*//' | sort -u > have.txt
other=$(comm -23 need.txt have.txt | grep -vxE '__errno_location|pthread_tryjoin_np' || true)
[ -z "$other" ] || { echo "Symbols the shim does not cover:"; echo "$other"; exit 1; }

cat > shim.c <<'C'
#include <dlfcn.h>
#include <errno.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <unistd.h>

int *__errno_location(void) { return (int *)&errno; }

/* approximation: busy while the thread is alive, otherwise join it */
int pthread_tryjoin_np(pthread_t t, void **ret) {
  if (pthread_kill(t, 0) == 0) return EBUSY;
  return pthread_join(t, ret);
}

/* Turn off heap pointer tagging: tagged pointers do not fit in a JS number.
   -204 is Bionic M_BIONIC_SET_HEAP_TAGGING_LEVEL, 0 is M_HEAP_TAGGING_LEVEL_NONE.
   The call exists from Android 12 (API 31). */
__attribute__((constructor)) static void untag(void) {
  int (*opt)(int, int) = (int (*)(int, int))dlsym(RTLD_DEFAULT, "mallopt");
  if (!opt) {
    fprintf(stderr, "android-shim: mallopt not found; heap tagging not turned off (needs Android 12 or newer)\n");
    _exit(1);
  }
  int rc = opt(-204, 0);
  if (rc != 1) {
    fprintf(stderr, "android-shim: mallopt(-204, 0) returned %d; heap tagging not turned off (needs Android 12 or newer)\n", rc);
    _exit(1);
  }
  fprintf(stderr, "android-shim: heap pointer tagging off\n");
}
C
clang -shared -fPIC -O2 -o libbionic_shim.so shim.c -ldl
patchelf --add-needed libm.so --add-needed libdl.so --add-needed "$PWD/libbionic_shim.so" \
  --output libopentui.new libopentui.so.orig
mv libopentui.new libopentui.so
echo "OpenTUI patched for Android"
