'use strict';

const RELEASE_URL = 'https://github.com/noqter/QUANT/releases/tag/v1.20.0';
const CATALOG_URL = './ui/en.json';
const CATEGORY_NAMES = {
  all: 'All tools',
  media: 'Recording & media',
  images: 'Images & colour',
  online: 'Online media',
  other: 'Everyday & more'
};
const AVAILABLE = new Set([
  'count', 'case', 'lines', 'json', 'b64', 'urlencode', 'password', 'uuid',
  'color', 'epoch', 'units', 'percent', 'watch', 'countdown', 'draw',
  'finder', 'palette', 'imageinfo', 'contrast', 'shades', 'gradient',
  'rotate', 'crop', 'convert', 'resize', 'jpeg', 'pixel', 'blur',
  'avatar', 'border', 'effects'
]);
const CATEGORY_ICONS = { media: '▣', images: '◈', online: '↗', other: '⌘' };
const TOOL_ICONS = {
  count: '¶', case: 'Aa', lines: '☷', json: '{}', b64: '64',
  urlencode: '%', password: '▣', uuid: '⊞', color: '◉', epoch: '◷',
  units: '⇄', percent: '%', watch: '◴', countdown: '◷', draw: '⚄',
  finder: '⌖', palette: '▨', imageinfo: '▧', contrast: '◑', shades: '◐',
  gradient: '◒', rotate: '⟳', crop: '⌗', convert: '⇄', resize: '⤢',
  jpeg: '▦', pixel: '▦', blur: '◌', avatar: '◉', border: '▣', effects: '✦'
};
const state = {
  tools: [],
  view: 'all',
  search: '',
  activeTool: null,
  favorites: new Set(readFavorites()),
  wasm: { rust: null, cpp: null },
  objectUrl: null,
  outputUrl: null,
  toolCleanup: null
};
const content = document.getElementById('content');
const searchInput = document.getElementById('toolSearch');

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem('quant-web-favorites') || '[]');
    return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
  } catch (error) {
    console.warn('Could not read saved favorites:', error);
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem('quant-web-favorites', JSON.stringify([...state.favorites]));
  } catch (error) {
    console.warn('Could not save favorites:', error);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function categoryName(category) {
  return CATEGORY_NAMES[category] || 'More tools';
}

function toolIcon(id, category) {
  return TOOL_ICONS[id] || CATEGORY_ICONS[category] || '✦';
}

function toolSearchText(tool) {
  return [tool.title, tool.sub, tool.id, tool.tags, categoryName(tool.category)]
    .filter(Boolean).join(' ').toLowerCase();
}

function filteredTools() {
  let tools = state.tools;
  if (state.view === 'favorites') {
    tools = tools.filter(tool => state.favorites.has(tool.id));
  } else if (state.view !== 'all') {
    tools = tools.filter(tool => tool.category === state.view);
  }
  const query = state.search.trim().toLowerCase();
  if (query) tools = tools.filter(tool => toolSearchText(tool).includes(query));
  if (state.filter === 'desktop') tools = tools.filter(tool => !AVAILABLE.has(tool.id));
  else if (state.filter === 'browser') tools = tools.filter(tool => AVAILABLE.has(tool.id));
  return tools;
}

function renderNavigation() {
  const categoryNav = document.getElementById('categoryNav');
  document.querySelectorAll('#primaryNav [data-view]').forEach(button => {
    button.classList.toggle('active', state.view === button.dataset.view);
  });
  const categories = [...new Set(state.tools.map(tool => tool.category))];
  categoryNav.innerHTML = categories.map(category => {
    const count = state.tools.filter(tool => tool.category === category).length;
    return `<button class="nav-item ${state.view === category ? 'active' : ''}" data-view="${escapeHtml(category)}">
      <span class="nav-icon">${toolIcon('', category)}</span>${escapeHtml(categoryName(category))}
      <span class="nav-count">${count}</span>
    </button>`;
  }).join('');
  document.getElementById('allCount').textContent = state.tools.length;
  document.getElementById('favoriteCount').textContent = state.favorites.size;
  document.getElementById('currentView').textContent =
    state.view === 'favorites' ? 'Favorites' : categoryName(state.view);
}

function toolCard(tool) {
  const available = AVAILABLE.has(tool.id);
  const favorite = state.favorites.has(tool.id);
  return `<article class="tool-card ${available ? 'available' : 'unavailable'}" data-tool-card="${escapeHtml(tool.id)}"
    ${available ? `tabindex="0" aria-label="Open ${escapeHtml(tool.title)}"` : ''}>
    <div class="tool-card-top">
      <span class="tool-icon" aria-hidden="true">${escapeHtml(toolIcon(tool.id, tool.category))}</span>
      <button class="favorite-button ${favorite ? 'selected' : ''}" data-favorite="${escapeHtml(tool.id)}"
        aria-label="${favorite ? 'Remove from' : 'Add to'} favorites" aria-pressed="${favorite}">★</button>
    </div>
    <h3>${escapeHtml(tool.title)}</h3>
    <p>${escapeHtml(tool.sub || 'A useful QUANT utility')}</p>
    <div class="tool-card-foot">
      <span class="availability">${available ? 'In browser' : 'Desktop only'}</span>
      ${available
        ? '<span class="card-arrow" aria-hidden="true">↗</span>'
        : `<a class="category-pill" href="${RELEASE_URL}" target="_blank" rel="noopener noreferrer">Get full version ↗</a>`}
    </div>
  </article>`;
}

function renderDashboard() {
  const tools = filteredTools();
  const isHome = state.view === 'all' && !state.search;
  const availableCount = state.tools.filter(tool => AVAILABLE.has(tool.id)).length;
  const unavailableCount = state.tools.length - availableCount;
  const title = state.search ? `Results for “${escapeHtml(state.search)}”`
    : state.view === 'favorites' ? 'Your favorites'
      : state.view === 'all' ? 'Explore tools' : categoryName(state.view);
  const description = state.search ? `${tools.length} matching ${tools.length === 1 ? 'tool' : 'tools'}`
    : state.view === 'favorites' ? 'Your saved tools, ready when you are'
      : 'Small utilities for your everyday work.';
  content.innerHTML = `
    ${isHome ? `<section class="hero">
      <div class="hero-kicker"><i></i> A little more useful, every day</div>
      <h1>Your tools.<br>All in one place.</h1>
      <p>Quick, thoughtful utilities that run right here in your browser. No sign-up, no uploads, no fuss.</p>
      <button class="hero-cta" data-scroll-tools>Explore the toolkit <span>↓</span></button>
      <div class="hero-visual" aria-hidden="true">✳</div>
    </section>
    <div class="stats-row">
      <span class="stat"><i class="stat-dot"></i><b>${availableCount}</b> browser-ready</span>
      <span class="stat"><i class="stat-dot amber"></i><b>${unavailableCount}</b> in the full version</span>
      <span class="stat">Everything runs on your device</span>
    </div>` : ''}
    <div class="section-head" id="toolList">
      <div><h2>${title}</h2><p>${description}</p></div>
      ${!state.search && state.view !== 'favorites' ? `<div class="view-tabs" role="group" aria-label="Filter by availability">
        <button class="view-tab ${state.filter === 'all' ? 'active' : ''}" data-filter="all">All</button>
        <button class="view-tab ${state.filter === 'browser' ? 'active' : ''}" data-filter="browser">In browser</button>
        <button class="view-tab ${state.filter === 'desktop' ? 'active' : ''}" data-filter="desktop">Desktop only</button>
      </div>` : ''}
    </div>
    <div class="tools-grid">${tools.length ? tools.map(toolCard).join('') : `
      <div class="empty-state"><strong>${state.view === 'favorites' ? 'No favorites just yet' : 'No tools found'}</strong>
      <p>${state.view === 'favorites' ? 'Tap the star on any tool to keep it close.' : 'Try a different search or category.'}</p></div>`}
    </div>`;
  bindDashboard();
}

function bindDashboard() {
  content.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    state.view = button.dataset.view;
    state.activeTool = null;
    closeSidebar();
    render();
  }));
  content.querySelectorAll('[data-favorite]').forEach(button => button.addEventListener('click', event => {
    event.stopPropagation();
    const id = button.dataset.favorite;
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    saveFavorites();
    render();
  }));
  content.querySelectorAll('[data-tool-card].available').forEach(card => {
    const open = () => openTool(card.dataset.toolCard);
    card.addEventListener('click', event => {
      if (!event.target.closest('button,a')) open();
    });
    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
  content.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    render();
  }));
  content.querySelector('[data-scroll-tools]')?.addEventListener('click', () => {
    document.getElementById('toolList')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function openTool(id) {
  releaseToolUrls();
  state.activeTool = state.tools.find(tool => tool.id === id) || null;
  if (!state.activeTool) return;
  render();
  history.replaceState(null, '', `#tool=${encodeURIComponent(id)}`);
}

function closeTool() {
  releaseToolUrls();
  state.activeTool = null;
  history.replaceState(null, '', location.pathname + location.search);
  render();
}

function toolHeading(tool) {
  return `<button class="back-button" data-back>← &nbsp;Back to tools</button>
    <div class="tool-page-heading"><span class="tool-icon">${escapeHtml(toolIcon(tool.id, tool.category))}</span>
      <div><h1>${escapeHtml(tool.title)}</h1><p>${escapeHtml(tool.sub || 'A useful QUANT utility')}</p></div>
    </div>`;
}

function renderUnavailable(tool) {
  content.innerHTML = `<section class="tool-page">${toolHeading(tool)}
    <div class="tool-panel"><div class="tool-banner">
      <strong>This tool needs the full QUANT desktop app.</strong><br>
      It isn't available in the browser port. Get the complete Windows version to use it.
      <p><a href="${RELEASE_URL}" target="_blank" rel="noopener noreferrer">Download QUANT v1.20.0 ↗</a></p>
    </div></div></section>`;
  content.querySelector('[data-back]').addEventListener('click', closeTool);
}

function renderTool(tool) {
  if (!AVAILABLE.has(tool.id)) return renderUnavailable(tool);
  content.innerHTML = `<section class="tool-page">${toolHeading(tool)}<div class="tool-panel" id="toolPanel">${toolMarkup(tool.id)}</div></section>`;
  content.querySelector('[data-back]').addEventListener('click', closeTool);
  bindTool(tool.id);
}

function render() {
  renderNavigation();
  if (state.activeTool) renderTool(state.activeTool);
  else renderDashboard();
}

function textMarkup(id) {
  const markup = {
    count: `<label class="field-label" for="sourceText">Your text</label><textarea class="tool-textarea" id="sourceText" placeholder="Type or paste text here…"></textarea>
      <div class="metric-grid" id="textMetrics"></div>`,
    case: `<label class="field-label" for="sourceText">Your text</label><textarea class="tool-textarea" id="sourceText" placeholder="Type or paste text here…"></textarea>
      <div class="tool-controls"><button class="secondary-button" data-case="upper">UPPERCASE</button><button class="secondary-button" data-case="lower">lowercase</button>
      <button class="secondary-button" data-case="title">Title Case</button><button class="secondary-button" data-case="sentence">Sentence case</button></div>
      <label class="field-label" for="toolOutput">Result</label><textarea class="tool-textarea" id="toolOutput" readonly></textarea><button class="secondary-button" data-copy>Copy result</button>`,
    lines: `<label class="field-label" for="sourceText">One item per line</label><textarea class="tool-textarea" id="sourceText" placeholder="Paste your list…"></textarea>
      <div class="tool-controls"><button class="secondary-button" data-lines="trim">Trim spaces</button><button class="secondary-button" data-lines="unique">Remove duplicates</button>
      <button class="secondary-button" data-lines="sort">Sort A–Z</button><button class="secondary-button" data-lines="reverse">Reverse</button></div>
      <textarea class="tool-textarea" id="toolOutput" readonly aria-label="Cleaned list"></textarea><button class="secondary-button" data-copy>Copy result</button>`,
    json: `<label class="field-label" for="sourceText">JSON input</label><textarea class="tool-textarea" id="sourceText" placeholder='{"hello":"world"}'></textarea>
      <div class="tool-controls"><button class="action-button" data-json="pretty">Format JSON</button><button class="secondary-button" data-json="minify">Minify</button>
      <span class="tool-hint" id="toolMessage" aria-live="polite"></span></div><textarea class="tool-textarea" id="toolOutput" readonly aria-label="Formatted JSON"></textarea>
      <button class="secondary-button" data-copy>Copy result</button>`,
    b64: `<label class="field-label" for="sourceText">Text or Base64</label><textarea class="tool-textarea" id="sourceText" placeholder="Paste text here…"></textarea>
      <div class="tool-controls"><button class="action-button" data-b64="encode">Encode to Base64</button><button class="secondary-button" data-b64="decode">Decode Base64</button></div>
      <textarea class="tool-textarea" id="toolOutput" readonly aria-label="Conversion result"></textarea><button class="secondary-button" data-copy>Copy result</button>
      <p class="tool-hint" id="toolMessage" role="status"></p>`,
    urlencode: `<label class="field-label" for="sourceText">Text or encoded URL component</label><textarea class="tool-textarea" id="sourceText" placeholder="Paste text here…"></textarea>
      <div class="tool-controls"><button class="action-button" data-url="encode">Encode</button><button class="secondary-button" data-url="decode">Decode</button></div>
      <textarea class="tool-textarea" id="toolOutput" readonly aria-label="Conversion result"></textarea><button class="secondary-button" data-copy>Copy result</button>
      <p class="tool-hint" id="toolMessage" role="status"></p>`
  };
  return markup[id];
}

function toolMarkup(id) {
  const text = textMarkup(id);
  if (text) return text;
  const markup = {
    password: `<div class="tool-controls"><div class="input-stack"><label class="field-label" for="passwordLength">Length</label><input class="tool-input" id="passwordLength" type="number" min="8" max="128" value="20"></div>
      <label class="field-label"><input type="checkbox" id="passwordSymbols" checked> Include symbols</label></div>
      <button class="action-button" id="generatePassword">Generate password</button><p class="tool-output" id="toolOutput"></p><button class="secondary-button" data-copy>Copy password</button>`,
    uuid: `<button class="action-button" id="generateUuid">Generate UUID</button><p class="tool-output" id="toolOutput"></p><button class="secondary-button" data-copy>Copy UUID</button>`,
    color: `<div class="tool-controls"><input type="color" class="color-preview" id="colorInput" value="#70e4aa" aria-label="Pick a color">
      <div class="input-stack"><label class="field-label" for="hexInput">HEX</label><input class="tool-input" id="hexInput" value="#70e4aa"></div>
      <div class="input-stack"><label class="field-label" for="rgbInput">RGB</label><input class="tool-input" id="rgbInput" readonly></div></div>
      <button class="secondary-button" data-copy>Copy HEX</button>`,
    epoch: `<p class="tool-hint">Current time</p><p class="timer-display" id="epochNow"></p><div class="metric-grid" id="epochMetrics"></div>
      <label class="field-label" for="epochInput">Convert Unix timestamp to date</label><div class="tool-controls"><input class="tool-input" id="epochInput" type="number" placeholder="e.g. 1700000000">
      <button class="action-button" id="convertEpoch">Convert</button></div><p class="tool-output" id="toolOutput"></p>`,
    units: `<div class="tool-controls"><div class="input-stack"><label class="field-label" for="unitValue">Value</label><input class="tool-input" id="unitValue" type="number" value="1024"></div>
      <div class="input-stack"><label class="field-label" for="unitFrom">From</label><select class="tool-select" id="unitFrom"></select></div>
      <div class="input-stack"><label class="field-label" for="unitTo">To</label><select class="tool-select" id="unitTo"></select></div></div>
      <p class="tool-output" id="toolOutput"></p>`,
    percent: `<div class="tool-controls"><div class="input-stack"><label class="field-label" for="percentValue">Value</label><input class="tool-input" id="percentValue" type="number" value="25"></div>
      <div class="input-stack"><label class="field-label" for="percentTotal">Of total</label><input class="tool-input" id="percentTotal" type="number" value="200"></div></div>
      <p class="tool-output" id="toolOutput"></p><p class="tool-hint">Enter a value and a total to calculate the percentage.</p>`,
    watch: `<div class="timer-display" id="timerDisplay">00:00.00</div><div class="tool-controls"><button class="action-button" id="timerStart">Start</button>
      <button class="secondary-button" id="timerLap">Lap</button><button class="secondary-button" id="timerReset">Reset</button></div><div id="lapList"></div>`,
    countdown: `<div class="tool-controls"><div class="input-stack"><label class="field-label" for="countdownSeconds">Duration (seconds)</label><input class="tool-input" id="countdownSeconds" type="number" min="1" max="86400" value="60"></div></div>
      <div class="timer-display" id="timerDisplay">01:00</div><div class="tool-controls"><button class="action-button" id="timerStart">Start</button>
      <button class="secondary-button" id="timerReset">Reset</button></div><p class="tool-hint" id="toolMessage" role="status"></p>`,
    draw: `<label class="field-label" for="sourceText">Choices (one per line)</label><textarea class="tool-textarea" id="sourceText" placeholder="Coffee&#10;Tea&#10;Water"></textarea>
      <button class="action-button" id="drawChoice">Pick one</button><p class="timer-display" id="toolOutput" aria-live="polite">Ready?</p>`,
    imageinfo: imageMarkup('imageinfo'),
    finder: imageMarkup('finder'),
    palette: imageMarkup('palette'),
    contrast: `<div class="color-row"><label><span class="field-label">Text</span><input type="color" id="contrastText" value="#101114"></label>
      <label><span class="field-label">Background</span><input type="color" id="contrastBg" value="#70e4aa"></label>
      <div class="color-preview" id="contrastPreview"></div></div><div class="metric-grid" id="contrastMetrics"></div>`,
    shades: `<div class="color-row"><input type="color" class="color-preview" id="shadeColor" value="#70e4aa"><span id="shadeHex"></span></div><div class="swatches" id="shadeSwatches"></div>`,
    gradient: `<div class="tool-controls"><label><span class="field-label">Start</span><input type="color" class="color-preview" id="gradientStart" value="#70e4aa"></label>
      <label><span class="field-label">End</span><input type="color" class="color-preview" id="gradientEnd" value="#6078e8"></label>
      <div class="input-stack"><label class="field-label" for="gradientAngle">Angle</label><input class="tool-input" id="gradientAngle" type="number" min="0" max="360" value="120"></div></div>
      <div id="gradientPreview" style="border:1px solid #343a3b;border-radius:8px;height:110px;margin:12px 0"></div><p class="tool-output" id="toolOutput"></p><button class="secondary-button" data-copy>Copy CSS</button>`,
    rotate: imageMarkup('rotate'),
    crop: imageMarkup('crop'),
    convert: imageMarkup('convert'),
    resize: imageMarkup('resize'),
    jpeg: imageMarkup('jpeg'),
    pixel: imageMarkup('pixel'),
    blur: imageMarkup('blur'),
    avatar: imageMarkup('avatar'),
    border: imageMarkup('border'),
    effects: imageMarkup('effects')
  };
  return markup[id] || '';
}

function imageMarkup(id) {
  const controls = {
    rotate: `<label class="field-label" for="imageRotation">Rotation</label><select class="tool-select" id="imageRotation"><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option><option value="flip">Mirror</option></select>`,
    crop: `<label class="field-label" for="cropPercent">Center crop (%)</label><input class="tool-input" id="cropPercent" type="number" min="10" max="100" value="80">`,
    convert: `<label class="field-label" for="imageFormat">Output format</label><select class="tool-select" id="imageFormat"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select>`,
    resize: `<label class="field-label" for="resizeWidth">Max width (px)</label><input class="tool-input" id="resizeWidth" type="number" min="1" max="12000" value="1200">`,
    jpeg: `<label class="field-label" for="jpegQuality">Quality (%)</label><input class="tool-input" id="jpegQuality" type="range" min="10" max="100" value="82"><span id="qualityLabel">82%</span>`,
    pixel: `<label class="field-label" for="pixelSize">Pixel size</label><input class="tool-input" id="pixelSize" type="range" min="4" max="48" value="12"><span id="pixelLabel">12 px</span>`,
    blur: `<label class="field-label" for="blurAmount">Blur (px)</label><input class="tool-input" id="blurAmount" type="range" min="1" max="24" value="5"><span id="blurLabel">5 px</span>`,
    border: `<label class="field-label" for="borderSize">White border (px)</label><input class="tool-input" id="borderSize" type="number" min="1" max="300" value="24">`,
    avatar: `<span class="tool-hint">The image is centered and clipped to a circle.</span>`,
    effects: `<label class="field-label" for="imageEffect">Effect</label><select class="tool-select" id="imageEffect"><option value="grayscale(1)">Grayscale</option><option value="sepia(1)">Sepia</option><option value="contrast(1.25) saturate(1.2)">Vivid</option><option value="none">Original</option></select>`
  };
  const action = ['imageinfo', 'finder', 'palette'].includes(id)
    ? ''
    : '<button class="action-button" id="applyImage">Apply &amp; download</button>';
  const note = id === 'finder' ? '<p class="tool-hint">Click the image to inspect a pixel.</p>'
    : id === 'palette' ? '<button class="secondary-button" id="scanPalette">Find main colors</button>'
      : '';
  return `<input id="imageFile" type="file" accept="image/*" hidden><label class="drop-zone" for="imageFile" id="dropZone">＋<strong>Choose an image</strong><span>or drop a file here · processed locally</span></label>
    <div class="tool-controls">${controls[id] || ''}${action}</div><canvas id="imageCanvas" class="image-preview" hidden></canvas>
    ${note}<div class="metric-grid" id="imageMetrics"></div><p class="tool-output" id="toolOutput" aria-live="polite"></p>`;
}

function bindTool(id) {
  if (['count', 'case', 'lines', 'json', 'b64', 'urlencode'].includes(id)) bindTextTool(id);
  else if (id === 'password') bindPassword();
  else if (id === 'uuid') bindUuid();
  else if (id === 'color') bindColor();
  else if (id === 'epoch') bindEpoch();
  else if (id === 'units') bindUnits();
  else if (id === 'percent') bindPercent();
  else if (id === 'watch') bindTimer(false);
  else if (id === 'countdown') bindTimer(true);
  else if (id === 'draw') bindDraw();
  else if (id === 'contrast') bindContrast();
  else if (id === 'shades') bindShades();
  else if (id === 'gradient') bindGradient();
  else if (['imageinfo', 'finder', 'palette', 'rotate', 'crop', 'convert', 'resize', 'jpeg', 'pixel', 'blur', 'avatar', 'border', 'effects'].includes(id)) bindImage(id);
  bindCopy();
}

function bindTextTool(id) {
  const input = document.getElementById('sourceText');
  const output = document.getElementById('toolOutput');
  const metrics = document.getElementById('textMetrics');
  if (id === 'count') {
    const update = () => {
      const text = input.value;
      const words = state.wasm.rust && new TextEncoder().encode(text).length <= state.wasm.rust.exports.quant_input_capacity()
        ? rustWordCount(text) : (text.trim() ? (text.trim().match(/\S+/gu) || []).length : 0);
      metrics.innerHTML = [
        ['Characters', text.length],
        ['Words', words],
        ['Lines', text.length ? text.split(/\r\n|\r|\n/).length : 0]
      ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join('');
    };
    input.addEventListener('input', update);
    update();
    return;
  }
  if (id === 'case') {
    content.querySelectorAll('[data-case]').forEach(button => button.addEventListener('click', () => {
      const text = input.value;
      const mode = button.dataset.case;
      output.value = mode === 'upper' ? text.toLocaleUpperCase()
        : mode === 'lower' ? text.toLocaleLowerCase()
          : mode === 'title' ? text.toLocaleLowerCase().replace(/(^|[\s\p{P}])([^\s\p{P}])/gu, (_, lead, char) => lead + char.toLocaleUpperCase())
            : text.toLocaleLowerCase().replace(/(^\s*\p{L}|[.!?]\s*\p{L})/gu, match => match.toLocaleUpperCase());
    }));
    return;
  }
  if (id === 'lines') {
    content.querySelectorAll('[data-lines]').forEach(button => button.addEventListener('click', () => {
      let lines = input.value.split(/\r\n|\r|\n/);
      if (button.dataset.lines === 'trim') lines = lines.map(line => line.trim()).filter(Boolean);
      if (button.dataset.lines === 'unique') {
        const seen = new Set();
        lines = lines.filter(line => !seen.has(line) && seen.add(line));
      }
      if (button.dataset.lines === 'sort') lines.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      if (button.dataset.lines === 'reverse') lines.reverse();
      output.value = lines.join('\n');
    }));
    return;
  }
  if (id === 'json') {
    content.querySelectorAll('[data-json]').forEach(button => button.addEventListener('click', () => {
      try {
        const value = JSON.parse(input.value);
        output.value = button.dataset.json === 'pretty' ? JSON.stringify(value, null, 2) : JSON.stringify(value);
        document.getElementById('toolMessage').textContent = 'Valid JSON';
      } catch (error) {
        document.getElementById('toolMessage').textContent = `Invalid JSON: ${error.message}`;
      }
    }));
    return;
  }
  if (id === 'b64') {
    content.querySelectorAll('[data-b64]').forEach(button => button.addEventListener('click', () => {
      try {
        output.value = button.dataset.b64 === 'encode' ? encodeBase64(input.value) : decodeBase64(input.value);
        document.getElementById('toolMessage').textContent = 'Done';
      } catch (error) {
        document.getElementById('toolMessage').textContent = `Could not convert: ${error.message}`;
      }
    }));
    return;
  }
  content.querySelectorAll('[data-url]').forEach(button => button.addEventListener('click', () => {
    try {
      output.value = button.dataset.url === 'encode' ? encodeURIComponent(input.value) : decodeURIComponent(input.value);
      document.getElementById('toolMessage').textContent = 'Done';
    } catch (error) {
      document.getElementById('toolMessage').textContent = `Could not decode: ${error.message}`;
    }
  }));
}

function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function decodeBase64(text) {
  const binary = atob(text.trim());
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function bindPassword() {
  document.getElementById('generatePassword').addEventListener('click', () => {
    const length = Number(document.getElementById('passwordLength').value);
    if (!Number.isInteger(length) || length < 8 || length > 128) {
      document.getElementById('toolOutput').textContent = 'Choose a length from 8 to 128.';
      return;
    }
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789' +
      (document.getElementById('passwordSymbols').checked ? '!@#$%^&*()-_=+[]{}' : '');
    const bound = Math.floor(256 / alphabet.length) * alphabet.length;
    const chars = [];
    while (chars.length < length) {
      const bytes = new Uint8Array(length - chars.length + 8);
      crypto.getRandomValues(bytes);
      for (const byte of bytes) if (byte < bound && chars.length < length) chars.push(alphabet[byte % alphabet.length]);
    }
    document.getElementById('toolOutput').textContent = chars.join('');
  });
}

function bindUuid() {
  document.getElementById('generateUuid').addEventListener('click', () => {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    document.getElementById('toolOutput').textContent =
      `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  });
  document.getElementById('generateUuid').click();
}

function bindColor() {
  const picker = document.getElementById('colorInput');
  const hex = document.getElementById('hexInput');
  const rgb = document.getElementById('rgbInput');
  const update = value => {
    const normalized = normalizeHex(value);
    if (!normalized) return;
    picker.value = normalized;
    hex.value = normalized;
    const [r, g, b] = hexToRgb(normalized);
    rgb.value = `${r}, ${g}, ${b}`;
    document.querySelector('[data-copy]').dataset.copyValue = normalized;
  };
  picker.addEventListener('input', () => update(picker.value));
  hex.addEventListener('input', () => update(hex.value));
  update(picker.value);
}

function bindEpoch() {
  const refresh = () => {
    const now = Date.now();
    document.getElementById('epochNow').textContent = Math.floor(now / 1000);
    document.getElementById('epochMetrics').innerHTML = [
      ['Milliseconds', now],
      ['ISO date', new Date(now).toISOString()]
    ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong>${escapeHtml(value)}</strong></div>`).join('');
  };
  refresh();
  const timer = setInterval(refresh, 1000);
  state.toolCleanup = () => clearInterval(timer);
  document.getElementById('convertEpoch').addEventListener('click', () => {
    const value = Number(document.getElementById('epochInput').value);
    const milliseconds = Math.abs(value) < 1e12 ? value * 1000 : value;
    const date = new Date(milliseconds);
    document.getElementById('toolOutput').textContent = Number.isFinite(date.getTime()) ? date.toISOString() : 'Enter a valid timestamp.';
  });
}

function bindUnits() {
  const names = ['B', 'KB', 'MB', 'GB', 'TB'];
  const from = document.getElementById('unitFrom');
  const to = document.getElementById('unitTo');
  for (const name of names) {
    from.add(new Option(name, name));
    to.add(new Option(name, name));
  }
  from.value = 'KB';
  to.value = 'MB';
  const calculate = () => {
    const value = Number(document.getElementById('unitValue').value);
    const result = value * 1024 ** (names.indexOf(from.value) - names.indexOf(to.value));
    document.getElementById('toolOutput').textContent = Number.isFinite(result) ? `${formatNumber(result)} ${to.value}` : 'Enter a valid number.';
  };
  [from, to, document.getElementById('unitValue')].forEach(input => input.addEventListener('input', calculate));
  calculate();
}

function bindPercent() {
  const update = () => {
    const value = Number(document.getElementById('percentValue').value);
    const total = Number(document.getElementById('percentTotal').value);
    const scaled = total ? value * 100000 / total : NaN;
    const wasmSafe = Number.isInteger(value) && Number.isInteger(total) && total !== 0 &&
      Math.abs(value) <= 2147483647 && Math.abs(total) <= 2147483647 &&
      Number.isFinite(scaled) && Math.abs(scaled) <= 2147483647;
    const ratio = state.wasm.cpp && wasmSafe
      ? state.wasm.cpp(value, total) / 1000 : (total ? value / total * 100 : NaN);
    document.getElementById('toolOutput').textContent = Number.isFinite(ratio) ? `${formatNumber(ratio)}%` : 'Enter a non-zero total.';
  };
  ['percentValue', 'percentTotal'].forEach(id => document.getElementById(id).addEventListener('input', update));
  update();
}

function bindTimer(countdown) {
  const display = document.getElementById('timerDisplay');
  const start = document.getElementById('timerStart');
  const reset = document.getElementById('timerReset');
  const lap = document.getElementById('timerLap');
  let interval = null;
  let startAt = 0;
  let elapsed = 0;
  let deadline = 0;
  let remaining = 0;
  const duration = () => Math.min(86400, Math.max(1, Number(document.getElementById('countdownSeconds')?.value) || 1)) * 1000;
  const format = milliseconds => {
    const centiseconds = Math.floor(milliseconds / 10) % 100;
    const seconds = Math.floor(milliseconds / 1000) % 60;
    const minutes = Math.floor(milliseconds / 60000);
    return countdown ? `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
  };
  const update = () => {
    const now = performance.now();
    const value = countdown ? Math.max(0, deadline - now) : elapsed + (startAt ? now - startAt : 0);
    display.textContent = format(value);
    if (countdown && value <= 0 && interval) {
      clearInterval(interval);
      interval = null;
      startAt = 0;
      remaining = 0;
      document.getElementById('toolMessage').textContent = 'Time is up.';
    }
  };
  start.addEventListener('click', () => {
    if (interval) {
      if (countdown) {
        remaining = Math.max(0, deadline - performance.now());
        clearInterval(interval); interval = null; startAt = 0;
        start.textContent = 'Resume';
      } else {
        elapsed += performance.now() - startAt; startAt = 0;
        clearInterval(interval); interval = null; start.textContent = 'Resume';
      }
      update();
      return;
    }
    if (countdown) {
      if (!remaining) remaining = duration();
      deadline = performance.now() + remaining;
      startAt = 1;
    } else startAt = performance.now();
    document.getElementById('toolMessage') && (document.getElementById('toolMessage').textContent = '');
    start.textContent = 'Pause';
    interval = setInterval(update, 30);
  });
  reset.addEventListener('click', () => {
    clearInterval(interval); interval = null; startAt = 0; elapsed = 0;
    remaining = countdown ? duration() : 0;
    deadline = countdown ? performance.now() + remaining : 0;
    start.textContent = 'Start';
    const list = document.getElementById('lapList');
    if (list) list.innerHTML = '';
    document.getElementById('toolMessage') && (document.getElementById('toolMessage').textContent = '');
    update();
  });
  if (lap) lap.addEventListener('click', () => {
    if (!startAt) return;
    const row = document.createElement('div');
    row.className = 'metric';
    row.textContent = `Lap ${document.getElementById('lapList').children.length + 1} · ${display.textContent}`;
    document.getElementById('lapList').prepend(row);
  });
  if (countdown) {
    remaining = duration();
    deadline = performance.now() + remaining;
    document.getElementById('countdownSeconds').addEventListener('input', () => {
      if (!interval) {
        remaining = duration();
        deadline = performance.now() + remaining;
        update();
      }
    });
  }
  state.toolCleanup = () => clearInterval(interval);
  update();
}

function bindDraw() {
  document.getElementById('drawChoice').addEventListener('click', () => {
    const choices = document.getElementById('sourceText').value.split(/\r\n|\r|\n/).map(line => line.trim()).filter(Boolean);
    const output = document.getElementById('toolOutput');
    if (!choices.length) {
      output.textContent = 'Add at least one choice.';
      return;
    }
    const bytes = crypto.getRandomValues(new Uint32Array(1));
    output.textContent = choices[bytes[0] % choices.length];
  });
}

function bindContrast() {
  const text = document.getElementById('contrastText');
  const background = document.getElementById('contrastBg');
  const preview = document.getElementById('contrastPreview');
  const update = () => {
    preview.style.background = background.value;
    preview.style.color = text.value;
    preview.textContent = 'Aa';
    preview.style.display = 'grid';
    preview.style.placeItems = 'center';
    const ratio = contrastRatio(text.value, background.value);
    document.getElementById('contrastMetrics').innerHTML = [
      ['Ratio', `${ratio.toFixed(2)}:1`],
      ['AA normal', ratio >= 4.5 ? 'Pass' : 'Fail'],
      ['AA large', ratio >= 3 ? 'Pass' : 'Fail']
    ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join('');
  };
  [text, background].forEach(input => input.addEventListener('input', update));
  update();
}

function bindShades() {
  const input = document.getElementById('shadeColor');
  const render = () => {
    const rgb = hexToRgb(input.value);
    document.getElementById('shadeHex').textContent = input.value.toUpperCase();
    document.getElementById('shadeSwatches').innerHTML = Array.from({ length: 9 }, (_, index) => {
      const amount = index / 8;
      const color = rgb.map(channel => Math.round(channel + (amount < .5 ? 255 - channel : -channel) * Math.abs(amount - .5) * 2));
      return `<button class="swatch" style="background:rgb(${color.join(',')})" title="${rgbToHex(color)}" data-shade="${rgbToHex(color)}"></button>`;
    }).join('');
    document.querySelectorAll('[data-shade]').forEach(button => button.addEventListener('click', () => {
      copyColor(button.dataset.shade);
    }));
  };
  input.addEventListener('input', render);
  render();
}

function bindGradient() {
  const start = document.getElementById('gradientStart');
  const end = document.getElementById('gradientEnd');
  const angle = document.getElementById('gradientAngle');
  const output = document.getElementById('toolOutput');
  const update = () => {
    const css = `linear-gradient(${Math.max(0, Math.min(360, Number(angle.value) || 0))}deg, ${start.value}, ${end.value})`;
    document.getElementById('gradientPreview').style.background = css;
    output.textContent = `background: ${css};`;
    document.querySelector('[data-copy]').dataset.copyValue = `background: ${css};`;
  };
  [start, end, angle].forEach(input => input.addEventListener('input', update));
  update();
}

function bindImage(id) {
  const input = document.getElementById('imageFile');
  const canvas = document.getElementById('imageCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const status = document.getElementById('toolOutput');
  const drop = document.getElementById('dropZone');
  let sourceImage = null;
  const loadFile = file => {
    if (!file || !file.type.startsWith('image/')) {
      status.textContent = 'Choose a supported image file.';
      return;
    }
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (image.width * image.height > 80000000) {
        status.textContent = 'This image is too large to safely process in the browser.';
        URL.revokeObjectURL(state.objectUrl);
        state.objectUrl = null;
        return;
      }
      sourceImage = image;
      canvas.width = image.width;
      canvas.height = image.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0);
      canvas.hidden = false;
      status.textContent = `${image.width} × ${image.height} · ${formatBytes(file.size)}`;
      drop.innerHTML = `✓ <strong>${escapeHtml(file.name)}</strong><span>Choose another image to replace it</span>`;
      if (id === 'imageinfo') {
        document.getElementById('imageMetrics').innerHTML = [
          ['Dimensions', `${image.width} × ${image.height}`],
          ['Aspect ratio', aspectRatio(image.width, image.height)],
          ['File size', formatBytes(file.size)]
        ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join('');
      }
    };
    image.onerror = () => { status.textContent = 'The selected image could not be opened.'; };
    image.src = state.objectUrl;
  };
  input.addEventListener('change', () => loadFile(input.files?.[0]));
  for (const eventName of ['dragenter', 'dragover']) {
    drop.addEventListener(eventName, event => { event.preventDefault(); drop.style.borderColor = '#70e4aa'; });
  }
  for (const eventName of ['dragleave', 'drop']) {
    drop.addEventListener(eventName, event => { event.preventDefault(); drop.style.borderColor = ''; });
  }
  drop.addEventListener('drop', event => loadFile(event.dataTransfer.files?.[0]));
  if (id === 'finder') {
    canvas.addEventListener('click', event => {
      if (!sourceImage) return;
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor((event.clientX - rect.left) * canvas.width / rect.width);
      const y = Math.floor((event.clientY - rect.top) * canvas.height / rect.height);
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
      const hex = rgbToHex([r, g, b]);
      status.textContent = `${hex.toUpperCase()} · rgb(${r}, ${g}, ${b})`;
      status.style.color = hex;
      document.querySelector('[data-copy]').dataset.copyValue = hex;
    });
  }
  if (id === 'palette') {
    document.getElementById('scanPalette').addEventListener('click', () => {
      if (!sourceImage) { status.textContent = 'Choose an image first.'; return; }
      const sample = document.createElement('canvas');
      const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
      sample.width = Math.min(160, canvas.width);
      sample.height = Math.min(160, canvas.height);
      sampleCtx.drawImage(sourceImage, 0, 0, sample.width, sample.height);
      const pixels = sampleCtx.getImageData(0, 0, sample.width, sample.height).data;
      const colors = new Map();
      for (let i = 0; i < pixels.length; i += 4 * 5) {
        const key = [pixels[i] >> 4, pixels[i + 1] >> 4, pixels[i + 2] >> 4].join(',');
        colors.set(key, (colors.get(key) || 0) + 1);
      }
      const top = [...colors.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      document.getElementById('imageMetrics').innerHTML = `<div class="swatches">${top.map(([key]) => {
        const color = key.split(',').map(value => Number(value) * 16 + 8);
        const hex = rgbToHex(color);
        return `<button class="swatch" data-palette="${hex}" title="${hex}" style="background:${hex}"></button>`;
      }).join('')}</div>`;
      document.querySelectorAll('[data-palette]').forEach(button => button.addEventListener('click', () => {
        copyColor(button.dataset.palette);
      }));
      status.textContent = 'Click a swatch to copy its HEX value.';
    });
  }
  const apply = document.getElementById('applyImage');
  if (!apply) return;
  const rangeLabels = [
    ['jpegQuality', 'qualityLabel', '%'],
    ['pixelSize', 'pixelLabel', ' px'],
    ['blurAmount', 'blurLabel', ' px']
  ];
  rangeLabels.forEach(([inputId, labelId, suffix]) => {
    const range = document.getElementById(inputId);
    if (range) range.addEventListener('input', () => { document.getElementById(labelId).textContent = range.value + suffix; });
  });
  apply.addEventListener('click', () => {
    if (!sourceImage) { status.textContent = 'Choose an image first.'; return; }
    try {
      const outputCanvas = document.createElement('canvas');
      const outputCtx = outputCanvas.getContext('2d');
      let width = sourceImage.width, height = sourceImage.height;
      if (id === 'rotate') {
        const value = document.getElementById('imageRotation').value;
        const angle = value === 'flip' ? 0 : Number(value) * Math.PI / 180;
        const swap = value === '90' || value === '270';
        outputCanvas.width = swap ? height : width;
        outputCanvas.height = swap ? width : height;
        outputCtx.translate(outputCanvas.width / 2, outputCanvas.height / 2);
        if (value === 'flip') outputCtx.scale(-1, 1);
        else outputCtx.rotate(angle);
        outputCtx.drawImage(sourceImage, -width / 2, -height / 2);
      } else if (id === 'crop') {
        const ratio = Math.min(100, Math.max(10, Number(document.getElementById('cropPercent').value) || 80)) / 100;
        outputCanvas.width = Math.round(width * ratio);
        outputCanvas.height = Math.round(height * ratio);
        outputCtx.drawImage(sourceImage, (width - outputCanvas.width) / 2, (height - outputCanvas.height) / 2,
          outputCanvas.width, outputCanvas.height, 0, 0, outputCanvas.width, outputCanvas.height);
      } else if (id === 'resize') {
        const maxWidth = Math.max(1, Number(document.getElementById('resizeWidth').value) || 1200);
        const scale = Math.min(1, maxWidth / width);
        outputCanvas.width = Math.round(width * scale);
        outputCanvas.height = Math.round(height * scale);
        outputCtx.drawImage(sourceImage, 0, 0, outputCanvas.width, outputCanvas.height);
      } else if (id === 'pixel') {
        const size = Number(document.getElementById('pixelSize').value);
        outputCanvas.width = width;
        outputCanvas.height = height;
        outputCtx.imageSmoothingEnabled = false;
        const pixelCanvas = document.createElement('canvas');
        pixelCanvas.width = Math.max(1, Math.ceil(width / size));
        pixelCanvas.height = Math.max(1, Math.ceil(height / size));
        pixelCanvas.getContext('2d').drawImage(sourceImage, 0, 0, pixelCanvas.width, pixelCanvas.height);
        outputCtx.drawImage(pixelCanvas, 0, 0, width, height);
      } else {
        outputCanvas.width = width;
        outputCanvas.height = height;
        if (id === 'blur') outputCtx.filter = `blur(${document.getElementById('blurAmount').value}px)`;
        if (id === 'effects') outputCtx.filter = document.getElementById('imageEffect').value;
        if (id === 'avatar') {
          const side = Math.min(width, height);
          outputCanvas.width = side; outputCanvas.height = side;
          outputCtx.beginPath(); outputCtx.arc(side / 2, side / 2, side / 2, 0, Math.PI * 2); outputCtx.clip();
          outputCtx.drawImage(sourceImage, (side - width) / 2, (side - height) / 2);
        } else if (id === 'border') {
          const size = Math.max(1, Number(document.getElementById('borderSize').value) || 24);
          outputCanvas.width = width + size * 2; outputCanvas.height = height + size * 2;
          outputCtx.fillStyle = '#fff'; outputCtx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
          outputCtx.drawImage(sourceImage, size, size);
        } else outputCtx.drawImage(sourceImage, 0, 0);
      }
      const mime = id === 'convert' ? document.getElementById('imageFormat').value
        : id === 'jpeg' ? 'image/jpeg' : 'image/png';
      const quality = id === 'jpeg' ? Number(document.getElementById('jpegQuality').value) / 100 : .9;
      outputCanvas.toBlob(blob => {
        if (!blob) { status.textContent = 'Could not create the output image.'; return; }
        const url = URL.createObjectURL(blob);
        if (state.outputUrl) URL.revokeObjectURL(state.outputUrl);
        state.outputUrl = url;
        const link = document.createElement('a');
        link.href = url;
        link.download = `quant-${id}.${mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1]}`;
        link.textContent = `Download image · ${formatBytes(blob.size)}`;
        status.replaceChildren(link);
      }, mime, quality);
    } catch (error) {
      status.textContent = `Could not process this image: ${error.message}`;
    }
  });
}

function bindCopy() {
  content.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    const target = button.dataset.copyValue || document.getElementById('toolOutput')?.value ||
      document.getElementById('toolOutput')?.textContent || '';
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      const previous = button.textContent;
      button.textContent = 'Copied!';
      setTimeout(() => { if (button.isConnected) button.textContent = previous; }, 1200);
    } catch (error) {
      button.textContent = `Copy failed: ${error.message}`;
    }
  }));
}

async function copyColor(value) {
  const status = document.getElementById('toolOutput') || document.getElementById('shadeHex');
  try {
    await navigator.clipboard.writeText(value);
    status.textContent = `Copied ${value}`;
  } catch (error) {
    status.textContent = `Copy failed: ${error.message}`;
  }
}

function releaseToolUrls() {
  if (state.toolCleanup) state.toolCleanup();
  state.toolCleanup = null;
  for (const key of ['objectUrl', 'outputUrl']) {
    if (state[key]) URL.revokeObjectURL(state[key]);
    state[key] = null;
  }
}

function normalizeHex(value) {
  const input = value.trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(input)) return '#' + [...input].map(char => char + char).join('').toLowerCase();
  return /^[\da-f]{6}$/i.test(input) ? `#${input.toLowerCase()}` : null;
}

function hexToRgb(value) {
  const hex = normalizeHex(value) || '#000000';
  return [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
}

function rgbToHex(rgb) {
  return `#${rgb.map(value => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`;
}

function luminance(hex) {
  const channels = hexToRgb(hex).map(value => {
    const normalized = value / 255;
    return normalized <= .04045 ? normalized / 12.92 : ((normalized + .055) / 1.055) ** 2.4;
  });
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
}

function contrastRatio(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + .05) / (values[1] + .05);
}

function aspectRatio(width, height) {
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let index = -1;
  do { value /= 1024; index++; } while (value >= 1024 && index < units.length - 1);
  return `${value.toFixed(1)} ${units[index]}`;
}

function formatNumber(value) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 }).format(value);
}

function rustWordCount(text) {
  const rust = state.wasm.rust;
  if (!rust) return (text.trim().match(/\S+/gu) || []).length;
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > rust.exports.quant_input_capacity()) return (text.trim().match(/\S+/gu) || []).length;
  const pointer = rust.exports.quant_input_ptr();
  new Uint8Array(rust.exports.memory.buffer, pointer, bytes.length).set(bytes);
  return rust.exports.quant_word_count(pointer, bytes.length);
}

async function loadWasm(file, onReady) {
  try {
    const response = await fetch(`./web/wasm/${file}`);
    if (!response.ok) return;
    const bytes = await response.arrayBuffer();
    const result = await WebAssembly.instantiate(bytes, {});
    onReady(result.instance);
  } catch (error) {
    console.info(`${file} is not built; using the browser implementation.`);
  }
}

function updateWasmStatus() {
  const ready = Number(Boolean(state.wasm.rust)) + Number(Boolean(state.wasm.cpp));
  document.getElementById('wasmStatus').textContent = ready
    ? `${ready}/2 WASM modules active` : 'Browser tools ready';
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarScrim').classList.remove('open');
}

function initControls() {
  document.getElementById('primaryNav').addEventListener('click', event => {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    if (state.activeTool) {
      history.replaceState(null, '', location.pathname + location.search);
      releaseToolUrls();
    }
    state.view = button.dataset.view;
    state.activeTool = null;
    closeSidebar();
    render();
  });
  document.getElementById('categoryNav').addEventListener('click', event => {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    if (state.activeTool) {
      history.replaceState(null, '', location.pathname + location.search);
      releaseToolUrls();
    }
    state.view = button.dataset.view;
    state.activeTool = null;
    closeSidebar();
    render();
  });
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    if (state.activeTool) {
      history.replaceState(null, '', location.pathname + location.search);
      releaseToolUrls();
    }
    state.activeTool = null;
    render();
  });
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === 'Escape' && state.activeTool) closeTool();
  });
  document.getElementById('openSidebar').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarScrim').classList.add('open');
  });
  document.getElementById('closeSidebar').addEventListener('click', closeSidebar);
  document.getElementById('sidebarScrim').addEventListener('click', closeSidebar);
}

async function init() {
  initControls();
  try {
    const response = await fetch(CATALOG_URL);
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
    const tools = await response.json();
    if (!Array.isArray(tools)) throw new Error('The QUANT tool catalog has an invalid format.');
    state.tools = tools;
    state.filter = 'all';
    render();
    const moduleResponse = await fetch('./web/wasm/modules.json');
    const modules = moduleResponse.ok ? await moduleResponse.json() : {};
    if (modules.rust === 'quant-rust.wasm') {
      loadWasm(modules.rust, instance => {
        if (instance.exports.memory instanceof WebAssembly.Memory &&
            typeof instance.exports.quant_input_ptr === 'function' &&
            typeof instance.exports.quant_input_capacity === 'function' &&
            typeof instance.exports.quant_word_count === 'function') {
          state.wasm.rust = instance;
        }
        updateWasmStatus();
        if (state.activeTool?.id === 'count') renderTool(state.activeTool);
      }).then(updateWasmStatus);
    }
    if (modules.cpp === 'quant-cpp.wasm') {
      loadWasm(modules.cpp, instance => {
        const fn = instance.exports.quant_percent_milli || instance.exports._quant_percent_milli;
        if (typeof fn === 'function') state.wasm.cpp = (value, total) => fn(value, total);
        updateWasmStatus();
        if (state.activeTool?.id === 'percent') renderTool(state.activeTool);
      });
    }
    const hash = new URLSearchParams(location.hash.slice(1));
    const toolId = hash.get('tool');
    if (toolId && AVAILABLE.has(toolId)) openTool(toolId);
  } catch (error) {
    content.innerHTML = `<div class="empty-state"><strong>Couldn't load QUANT's tool catalog</strong>
      <p>${escapeHtml(error.message)} Start a local web server from the repository root and open <code>/</code>.</p></div>`;
  }
}

init();
