# QUANT Web

QUANT Web is a static, browser-first port of the QUANT tool catalogue. It uses
HTML, CSS and JavaScript, with optional Rust and C++ WebAssembly modules. Image
and text tools run locally in the browser; this web port does not upload files.

## Run locally

From the repository root, start any static file server, for example:

```powershell
python -m http.server 8000
```

Open <http://localhost:8000/web/>. The server must also serve the repository's
`ui` directory because the web app reads its tool catalogue from `ui/en.json`.
Do not open `index.html` directly as a `file://` URL.

## Build the optional WebAssembly modules

Install the Rust `wasm32-unknown-unknown` target and Emscripten, activate the
Emscripten environment, then run:

```powershell
powershell -ExecutionPolicy Bypass -File web\wasm\build.ps1
```

The script writes `web/wasm/quant-rust.wasm` and
`web/wasm/quant-cpp.wasm`. The browser versions of the tools continue working
when these optional build outputs are absent.

## Availability

Browser-safe text, calculation, colour and image tools are available. Features
that require Windows capture, hardware access, drivers, desktop files, external
media services or other native functionality are shown as desktop-only instead
of being simulated. For all 104 tools, download the
[full QUANT v1.20.0 release](https://github.com/noqter/QUANT/releases/tag/v1.20.0).
