$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$rustManifest = Join-Path $PSScriptRoot "rust\Cargo.toml"
$rustTarget = Join-Path $root "target\web-wasm\wasm32-unknown-unknown\release\quant_wasm.wasm"
$rustOutput = Join-Path $PSScriptRoot "quant-rust.wasm"
$cppSource = Join-Path $PSScriptRoot "cpp\quant.cpp"
$cppOutput = Join-Path $PSScriptRoot "quant-cpp.wasm"

if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
    throw "Cargo is required to build the Rust WebAssembly module."
}
Push-Location $root
try {
    & cargo build --manifest-path $rustManifest --target wasm32-unknown-unknown --target-dir (Join-Path $root "target\web-wasm") --release
    if ($LASTEXITCODE -ne 0) { throw "Rust WebAssembly build failed." }
    Copy-Item -LiteralPath $rustTarget -Destination $rustOutput -Force
} finally {
    Pop-Location
}

if (-not (Get-Command emcc -ErrorAction SilentlyContinue)) {
    [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot "modules.json"), '{"rust":"quant-rust.wasm"}', [System.Text.UTF8Encoding]::new($false))
    Write-Warning "Rust WASM built. Emscripten is not installed; the C++ module remains unavailable."
    exit 0
}

& emcc $cppSource -O3 -s STANDALONE_WASM '-sEXPORTED_FUNCTIONS=["_quant_percent_milli"]' '-Wl,--no-entry' -o $cppOutput
if ($LASTEXITCODE -ne 0) { throw "C++ WebAssembly build failed." }

[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot "modules.json"), '{"rust":"quant-rust.wasm","cpp":"quant-cpp.wasm"}', [System.Text.UTF8Encoding]::new($false))
Write-Output "Built $rustOutput and $cppOutput"
