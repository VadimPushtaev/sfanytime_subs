(() => {
  if (globalThis.sfLocalSubtitlePlayer) {
    globalThis.sfLocalSubtitlePlayer.open();
    return;
  }

  const { decode, parseSRT, makeTimeline } = globalThis.sfLocalSubtitles;
  const host = document.createElement("sf-local-subtitle-player");
  host.className = "notranslate";
  host.translate = false;
  const shadow = host.attachShadow({ mode: "closed" });
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(`
    :host {
      all: initial; position: fixed; inset: 0; z-index: 2147483647;
      pointer-events: none; font: 14px/1.45 system-ui, sans-serif;
      color: #fff; color-scheme: dark;
    }
    [hidden] { display: none !important; }
    .caption-area {
      position: absolute; text-align: center; contain: layout style paint;
    }
    .caption {
      display: inline-block; max-width: 90%; box-sizing: border-box;
      white-space: pre-line; overflow-wrap: anywhere;
      font: 650 clamp(17px, 2.15vw, 36px)/1.24 system-ui, sans-serif;
      background: rgb(0 0 0 / 82%); color: #fff;
      padding: .16em .44em; border-radius: .18em;
    }
    .panel {
      pointer-events: auto; position: absolute; top: 16px; right: 16px;
      width: min(340px, calc(100vw - 32px)); max-height: calc(100vh - 32px);
      box-sizing: border-box; overflow: auto; padding: 16px;
      background: #17191e; border: 1px solid #494d58; border-radius: 12px;
      box-shadow: 0 8px 26px rgb(0 0 0 / 45%);
    }
    .header, .offset, .placement { display: flex; align-items: center; gap: 8px; }
    .header { justify-content: space-between; margin-bottom: 12px; }
    h2 { font-size: 16px; margin: 0; }
    label { display: block; font-weight: 600; }
    input, button { font: inherit; }
    input[type=file] { display: block; max-width: 100%; margin-top: 5px; }
    .offset { margin-top: 5px; }
    .placement { margin: 12px 0; }
    .placement span { margin-right: auto; font-weight: 600; }
    input[type=number] {
      width: 5em; padding: 4px 6px; border: 1px solid #666d7c;
      border-radius: 5px; background: #252831; color: #fff;
    }
    button {
      padding: 4px 8px; border: 1px solid #666d7c; border-radius: 5px;
      background: #252831; color: #fff; cursor: pointer;
    }
    button:hover { background: #353a46; }
    button:disabled { opacity: .5; cursor: default; }
    :focus-visible { outline: 2px solid #ffbd62; outline-offset: 2px; }
    p { margin: 10px 0; color: #d2d6e0; overflow-wrap: anywhere; }
    .hint { margin-top: 5px; font-size: 12px; }
  `);
  shadow.adoptedStyleSheets = [stylesheet];

  const captionArea = document.createElement("div");
  captionArea.className = "caption-area";
  captionArea.hidden = true;
  const caption = document.createElement("span");
  caption.className = "caption";
  captionArea.append(caption);

  function element(tag, attributes, text = "") {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.textContent = text;
    return node;
  }

  const panel = element("section", { class: "panel", "aria-label": "Custom subtitles" });
  const header = element("div", { class: "header" });
  const closeButton = element("button", { type: "button" }, "Close");
  header.append(element("h2", {}, "Custom subtitles"), closeButton);
  const fileLabel = element("label", { for: "subtitle-file" }, "Subtitle file (.srt)");
  const fileInput = element("input", { id: "subtitle-file", type: "file", accept: ".srt" });
  const status = element("p", { role: "status" }, "Choose an SRT file.");
  const offsetLabel = element("label", { for: "subtitle-offset" }, "Timing offset (seconds)");
  const offsetControls = element("div", { class: "offset" });
  const earlierButton = element("button", {
    type: "button", "data-shift": "-0.5", "aria-label": "Show subtitles half a second earlier",
  }, "−0.5");
  const laterButton = element("button", {
    type: "button", "data-shift": "0.5", "aria-label": "Show subtitles half a second later",
  }, "+0.5");
  const offsetInput = element("input", {
    id: "subtitle-offset", type: "number", step: "any", value: "0", "aria-describedby": "timing-hint",
  });
  offsetControls.append(earlierButton, offsetInput, laterButton);
  const hint = element("p", { class: "hint", id: "timing-hint" },
    "Negative shows subtitles earlier. Positive shows them later.");
  const multiplierLabel = element("label", { for: "subtitle-multiplier" }, "Timestamp multiplier");
  const multiplierControls = element("div", { class: "offset" });
  const multiplierInput = element("input", {
    id: "subtitle-multiplier", type: "number", step: "any", value: "1",
  });
  const frameRatePreset = element("button", {
    type: "button", title: "23.976 → 25 fps",
  }, "PAL speed-up");
  multiplierControls.append(multiplierInput, frameRatePreset);
  const clearButton = element("button", { type: "button", disabled: "" }, "Remove subtitles");
  const placement = element("div", {
    class: "placement", role: "group", "aria-labelledby": "subtitle-position",
  });
  const upButton = element("button", {
    type: "button", "aria-label": "Move custom subtitles up",
  }, "↑ Up");
  const downButton = element("button", {
    type: "button", "aria-label": "Move custom subtitles down",
  }, "↓ Down");
  placement.append(element("span", { id: "subtitle-position" }, "Subtitle position"), upButton, downButton);
  panel.append(header, fileLabel, fileInput, status, offsetLabel, offsetControls, hint,
    multiplierLabel, multiplierControls, placement, clearButton);
  shadow.append(captionArea, panel);

  let path = location.pathname;
  let fileRequest = 0;
  let video = null;
  let videoEvents;
  let timeline = null;
  let offset = 0;
  let multiplier = 1;
  let verticalPosition = 18;

  function render() {
    if (location.pathname !== path) {
      path = location.pathname;
      panel.hidden = true;
      clearSubtitles();
      return;
    }
    const text = video?.readyState && timeline ? timeline((video.currentTime - offset) / multiplier) : "";
    if (caption.textContent === text) return;
    caption.textContent = text;
    captionArea.hidden = !text;
  }

  function position() {
    const fullscreen = document.fullscreenElement;
    const parent = fullscreen && fullscreen.tagName !== "VIDEO" ? fullscreen : document.body;
    if (host.parentNode !== parent) parent.append(host);
    if (!video) return;

    const videoRect = video.getBoundingClientRect();
    const hostRect = host.getBoundingClientRect();
    const imageHeight = video.videoWidth
      ? Math.min(videoRect.height, videoRect.width * video.videoHeight / video.videoWidth)
      : videoRect.height;
    captionArea.style.left = `${videoRect.left - hostRect.left}px`;
    captionArea.style.width = `${videoRect.width}px`;
    captionArea.style.bottom = `${Math.max(0,
      hostRect.bottom - videoRect.bottom + (videoRect.height - imageHeight) / 2 + imageHeight * verticalPosition / 100
    )}px`;
  }

  const resizeObserver = new ResizeObserver(position);

  function attachVideo() {
    if (video?.isConnected) return;
    videoEvents?.abort();
    resizeObserver.disconnect();
    const candidates = [...document.querySelectorAll("video")];
    candidates.sort((first, second) =>
      second.clientWidth * second.clientHeight - first.clientWidth * first.clientHeight);
    video = candidates[0] || null;
    render();
    if (!video) return;

    videoEvents = new AbortController();
    const options = { signal: videoEvents.signal };
    for (const event of ["timeupdate", "seeking", "seeked", "play", "pause", "emptied"]) {
      video.addEventListener(event, render, options);
    }
    video.addEventListener("loadedmetadata", () => {
      position();
      render();
    }, options);
    video.addEventListener("resize", position, options);
    resizeObserver.observe(video);
    position();
  }

  function resetTiming() {
    offset = 0;
    offsetInput.value = "0";
    multiplier = 1;
    multiplierInput.value = "1";
  }

  function clearSubtitles() {
    fileRequest++;
    timeline = null;
    resetTiming();
    fileInput.value = "";
    status.textContent = "Choose an SRT file.";
    clearButton.disabled = true;
    render();
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    fileInput.value = "";
    const request = ++fileRequest;
    try {
      const cues = parseSRT(decode(await file.arrayBuffer()));
      if (request !== fileRequest) return;
      if (!cues.length) {
        status.textContent = "No subtitle cues found. Choose an extracted .srt file.";
        return;
      }

      if (timeline) resetTiming();
      timeline = makeTimeline(cues);
      clearButton.disabled = false;
      status.textContent = `${file.name} · ${cues.length.toLocaleString()} cues loaded`;
      attachVideo();
      render();
    } catch {
      if (request === fileRequest) status.textContent = "Could not read the file. Try selecting it again.";
    }
  });

  offsetInput.addEventListener("input", () => {
    if (!Number.isFinite(offsetInput.valueAsNumber)) return;
    offset = offsetInput.valueAsNumber;
    render();
  });
  for (const button of [earlierButton, laterButton]) {
    button.addEventListener("click", () => {
      offset = Math.round((offset + Number(button.dataset.shift)) * 1000) / 1000;
      offsetInput.value = String(offset);
      render();
    });
  }

  multiplierInput.addEventListener("input", () => {
    const value = multiplierInput.valueAsNumber;
    if (!Number.isFinite(value) || value <= 0) return;
    multiplier = value;
    render();
  });
  multiplierInput.addEventListener("blur", () => {
    multiplierInput.value = String(multiplier);
  });
  frameRatePreset.addEventListener("click", () => {
    multiplier = 0.95904;
    multiplierInput.value = String(multiplier);
    render();
  });

  function moveSubtitles(step) {
    verticalPosition = Math.max(4, Math.min(78, verticalPosition + step));
    upButton.disabled = verticalPosition === 78;
    downButton.disabled = verticalPosition === 4;
    position();
  }

  upButton.addEventListener("click", () => moveSubtitles(5));
  downButton.addEventListener("click", () => moveSubtitles(-5));
  closeButton.addEventListener("click", () => { panel.hidden = true; });
  clearButton.addEventListener("click", clearSubtitles);
  for (const event of ["keydown", "keyup", "keypress"]) {
    panel.addEventListener(event, (keyboardEvent) => keyboardEvent.stopPropagation());
  }

  new MutationObserver(() => {
    if (location.pathname !== path) render();
    if (!video?.isConnected) attachVideo();
  }).observe(document.body, { childList: true, subtree: true });

  window.addEventListener("resize", position);
  document.addEventListener("fullscreenchange", position);

  function open() {
    render();
    attachVideo();
    position();
    panel.hidden = false;
    fileInput.focus();
  }

  globalThis.sfLocalSubtitlePlayer = { open };
  open();
})();
