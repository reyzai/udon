# Udon on Android (Termux, arm64)

Udon has left the kitchen. It now runs its setup screens on a Samsung tablet, with no computer and no root.

Status: experimental, or al dente if you prefer. Android port by Bleak ([BleakNarratives](https://github.com/BleakNarratives)).

## Setup

You need Android 12 (API 31) or newer and Bun 1.5.0 or newer. Termux has a Bun package: `pkg install bun`. Do not use the install script from bun.sh. It picks the Linux glibc build, which cannot run on Android.

Until this change is merged, clone the `android-termux` branch of the Bludon fork. Then install the packages and the project, and start Udon:

```sh
pkg install git bun clang llvm patchelf
git clone -b android-termux https://github.com/BleakNarratives/Bludon.git
cd Bludon
bun install
bun apps/cli/src/main.ts
```

`bun install` runs the shim for you on Android. To run it by hand, use `bash scripts/android-shim.sh`. Use `bun --version` to check that Bun is 1.5.0 or newer.

## What it took

Android said no three times, in three different accents.

1. **"Unsupported target: android-arm64."** `@opentui/core` had no idea what Android was. It is patched to use the Linux arm64 musl library in both the asset lookup and the loader.
2. **The missing package.** `pi-tuck` and the musl library refused to install on Android. `bun.lock` now lets them in.
3. **"cannot locate symbol sinh."** Android keeps its math in `libm` and lacks two functions that musl expects. `scripts/android-shim.sh` links `libm`, supplies the two missing functions, and turns off heap pointer tagging so addresses fit in a JavaScript number.

## Know before you use it

- Bionic is not musl. The shim covers only the symbols found missing on one device.
- Loading the library turns off heap pointer tagging, a memory safety feature, for the whole process. The shim prints `android-shim: heap pointer tagging off` when this works. If the call fails, the shim prints the result and stops.
- The heap tagging call needs Android 12 (API 31) or newer. On Android 11 and older, the shim stops with an error.
- On Android, `bun install` runs the script again after every install. The manual command `bash scripts/android-shim.sh` also works.
- Agent sessions are not tested yet. The noodles are cooked, the meal is not.
- Keep an eye on memory: a full `bun lint` killed the terminal on a tablet with 3.3 GB of RAM.

Why did the noodle refuse to leave Android? It had finally found its `libm`.
