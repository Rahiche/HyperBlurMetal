"use strict";
const $ = (s) => document.querySelector(s);
const all = (s) => Array.from(document.querySelectorAll(s));
const clamp = (n) => Math.max(0, Math.min(1, n));
const assets = (name) => "assets/" + name + ".webp";
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const header = $("header");
function menu(open) {
  header.classList.toggle("open", open);
  $(".mobile").setAttribute("aria-expanded", open);
}
$(".mobile").onclick = () => menu(!header.classList.contains("open"));
$(".links").onclick = () => menu(false);
document.addEventListener("click", (e) => {
  if (!header.contains(e.target)) menu(false);
});
// Each foreground is an export of Studio's SwiftUI view on iPhone Simulator.
const scenes = [
  ["weather", "Forecast", "alpine_golden", "Weather cards over an Alpine lake"],
  ["focus", "Tilt shift", "tokyo_neon", "A band of sharp signs across Shibuya"],
  ["audio", "Now playing", "dune", "Artwork echoed in a blurred background"],
  ["lens", "Spotlight", "alpine_golden", "A circular focus area on a summit"],
  ["trip", "Boarding pass", "alpine_golden", "A frosted flight itinerary"],
  [
    "fade",
    "Story captions",
    "tokyo_neon",
    "A gradual transition into a legible title",
  ],
  [
    "alerts",
    "Notifications",
    "tokyo_neon",
    "Three alerts floating above Tokyo",
  ],
  ["wallet", "Portfolio", "dune", "A chart with two shared blur panels"],
  ["reveal", "Wipe", "alpine_golden", "An original and a filtered half"],
  ["wallpaper", "Wallpaper", "dune", "Wide uniform blur behind a clock"],
];

let current = 0,
  original = false,
  request = 0;
const dialog = $("dialog"),
  phone = $(".display");
const sceneIndex = (i) => (i + scenes.length) % scenes.length;
function picture(name, className) {
  const img = new Image();
  img.alt = "";
  img.className = className;
  img.src = assets(name);
  return img;
}

// Keep the outgoing layer visible until its replacement is decoded and opaque.
// Each transition owns its old layer, even when several taps arrive in a row.
function reveal(old, next, from, duration) {
  old.after(next);
  old.setAttribute("aria-hidden", "true");
  if (motion.matches) return old.remove();
  const animation = next.animate([from, { opacity: 1, transform: "none" }], {
    duration,
    easing: "cubic-bezier(.2,.7,.2,1)",
  });
  animation.onfinish = () => old.remove();
}

let landscape = $(".landscape"),
  screenImage = $(".screen");
async function changeLandscape(artwork, ticket) {
  if (landscape.firstElementChild.getAttribute("src") === assets(artwork))
    return;
  const next = document.createElement("div");
  next.className = "landscape";
  const base = picture(artwork, "");
  const haze = picture(
    artwork + (artwork === "tokyo_neon" ? "-40" : "-48"),
    "haze",
  );
  next.append(base, haze);
  try {
    await Promise.all([base.decode(), haze.decode()]);
  } catch {
    return; // The existing landscape is still usable.
  }
  if (ticket !== request) return;
  reveal(landscape, next, { opacity: 0 }, 520);
  landscape = next;
}

function warmNeighbors() {
  if (navigator.connection?.saveData) return;
  const names = [
    scenes[current][0] + (original ? "" : "-source"),
    scenes[sceneIndex(current - 1)][0],
    scenes[sceneIndex(current + 1)][0],
  ];
  for (const name of names) {
    const img = new Image();
    img.fetchPriority = "low";
    img.src = assets(name);
  }
}
if (document.readyState === "complete") warmNeighbors();
else addEventListener("load", warmNeighbors, { once: true });

let visible = 0,
  showingOriginal = false;
async function choose(i, raw = false, swipe) {
  current = sceneIndex(i);
  original = raw;
  const [image, name, artwork, description] = scenes[current];
  const ticket = ++request;
  const next = swipe || picture(image + (raw ? "-source" : ""), "screen");
  try {
    await next.decode();
  } catch {
    swipe?.remove();
    if (ticket !== request) return;
    current = visible;
    original = showingOriginal;
    notice("Image unavailable. Try again.");
    return;
  }
  if (ticket !== request) return swipe?.remove();
  const from = swipe ? { transform: swipe.style.transform } : { opacity: 0 };
  next.style.transform = "";
  next.alt = raw ? name + " without blur" : description;
  reveal(
    screenImage,
    next,
    from,
    swipe ? 310 : current === visible ? 190 : 340,
  );
  screenImage = next;
  visible = current;
  showingOriginal = raw;
  changeLandscape(artwork, ticket);
  $("#sceneName").textContent = name;
  $("#sceneCount").textContent =
    String(current + 1).padStart(2, "0") + " / " + scenes.length;
  phone.setAttribute("aria-pressed", raw);
  phone.setAttribute(
    "aria-label",
    raw ? "Show " + name : "Disable blur for " + name,
  );
  warmNeighbors();
}
$(".prev").onclick = () => choose(current - 1);
$(".next").onclick = () => choose(current + 1);

let finger,
  swiped = false;
phone.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  swiped = false;
  finger = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    width: phone.clientWidth,
  };
  phone.setPointerCapture(e.pointerId);
};
phone.onpointermove = (e) => {
  if (e.pointerId !== finger?.id || motion.matches) return;
  const dx = e.clientX - finger.x;
  if (!finger.preview) {
    if (Math.abs(dx) < Math.max(7, Math.abs(e.clientY - finger.y))) return;
    finger.direction = -Math.sign(dx);
    const index = sceneIndex(current + finger.direction);
    finger.preview = picture(scenes[index][0], "screen");
    screenImage.after(finger.preview);
  }
  const offset =
    finger.direction * clamp(1 + (finger.direction * dx) / finger.width);
  finger.preview.style.transform = "translateX(" + offset * 100 + "%)";
};
function endSwipe(e) {
  if (e.pointerId !== finger?.id) return;
  const { x, y, preview, direction } = finger;
  finger = null;
  const dx = e.clientX - x;
  const advance =
    e.type === "pointerup" &&
    Math.abs(dx) > 32 &&
    Math.abs(dx) > Math.abs(e.clientY - y);
  swiped = !!preview || advance;
  if (advance && (!preview || direction === -Math.sign(dx))) {
    choose(current - Math.sign(dx), false, preview);
  } else if (preview) {
    preview.animate(
      [
        { transform: preview.style.transform },
        { transform: "translateX(" + direction * 100 + "%)" },
      ],
      { duration: 190, easing: "ease-out" },
    ).onfinish = () => preview.remove();
  }
}
phone.onpointercancel = phone.onpointerup = endSwipe;
phone.onclick = (e) => {
  if (!swiped || e.detail === 0) choose(current, !original);
  swiped = false;
};

phone.title = "Tap to toggle blur. Swipe for the next demo.";
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") menu(false);
  if (dialog.open || !$(".deviceArea").contains(e.target)) return;
  if (e.key === "ArrowLeft") choose(current - 1);
  if (e.key === "ArrowRight") choose(current + 1);
});
for (const [i, [image, name]] of scenes.entries()) {
  const item = document.createElement("button");
  const thumbnail = new Image();
  thumbnail.alt = "";
  thumbnail.loading = "lazy";
  thumbnail.src = assets(image);
  item.append(thumbnail, name);
  item.onclick = () => {
    dialog.close();
    choose(i);
    phone.focus({ preventScroll: true });
    if (innerWidth > 700) window.scrollTo({ top: 0 });
    else $(".deviceArea").scrollIntoView({ block: "center" });
  };
  $(".thumbs").append(item);
}
all("[data-gallery]").forEach((b) => (b.onclick = () => dialog.showModal()));
$(".dialogTop button").onclick = () => dialog.close();
const movie = $(".movie"),
  video = $("video");
$(".play").onclick = () => {
  movie.showModal();
  video.currentTime = 0;
  video.play().catch(() => {});
};
$(".movie button").onclick = () => movie.close();
movie.onclose = () => video.pause();
movie.onclick = (e) => {
  if (
    e.target === movie &&
    (e.clientX < movie.offsetLeft ||
      e.clientX > movie.offsetLeft + movie.offsetWidth ||
      e.clientY < movie.offsetTop ||
      e.clientY > movie.offsetTop + movie.offsetHeight)
  )
    movie.close();
};
dialog.onclick = (e) => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (
    e.clientX < rect.x ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
    dialog.close();
};
function pressed(group, index) {
  all(group).forEach((button, i) =>
    button.setAttribute("aria-pressed", i === index),
  );
}
const story = $(".story"),
  stage = $(".fixedStage"),
  photo = $(".photo");
const titles = all("#stepTitle span"),
  steps = all(".steps button");
const stepPositions = [0, 0.48, 1];
const layers = all(".soft"),
  tiles = all(".tile");
let selected = -1,
  start,
  distance,
  lastProgress;
function measure() {
  start = story.getBoundingClientRect().top + scrollY;
  distance = Math.max(1, story.offsetHeight - stage.offsetHeight);
  const width = photo.clientWidth,
    height = photo.clientHeight;
  const positions = tiles.map((tile) => [tile.offsetLeft, tile.offsetTop]);
  tiles.forEach((tile, i) => {
    const [left, top] = positions[i];
    Object.assign(tile.querySelector("img").style, {
      width: width + "px",
      height: height + "px",
      left: -left + "px",
      top: -top + "px",
    });
  });
  update();
}
function smooth(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
// All visual states are reversible functions of native scroll position.
function renderStory(t) {
  if (t === lastProgress) return;
  lastProgress = t;
  const index = t < 0.22 ? 0 : t < 0.66 ? 1 : 2;
  if (index !== selected) {
    titles.forEach((title, i) =>
      title.setAttribute("aria-hidden", i !== index),
    );
    pressed(".steps button", index);
    selected = index;
  }
  const blur = Math.min(clamp((t - 0.005) / 0.415), clamp((0.92 - t) / 0.38));
  layers.forEach((layer, i) => {
    layer.style.opacity = smooth(blur * layers.length - i);
  });
  tiles.forEach((tile, i) => {
    tile.style.opacity = smooth((t - 0.55 - i * 0.09) / 0.21);
  });
}
function update() {
  const y = scrollY;
  header.classList.toggle("dark", y > 48);
  if (!motion.matches) renderStory(clamp((y - start) / distance));
  else if (selected < 0) renderStory(0);
}
steps.forEach((button, i) => {
  button.onclick = () => {
    const t = stepPositions[i];
    if (motion.matches) renderStory(t);
    else window.scrollTo({ top: start + t * distance });
  };
});
let queued = false;
addEventListener(
  "scroll",
  () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  },
  { passive: true },
);
const sizes = new ResizeObserver(measure);
[$(".hero"), story, stage, photo].forEach((el) => sizes.observe(el));
motion.addEventListener("change", () => {
  if (motion.matches) renderStory(stepPositions[selected]);
  measure();
});
measure();

// Slide the mask over a counter-translated source. The photo stays still, and
// no gradient or layout coordinates need to be recomputed during a drag.
const canvas = $(".canvas"),
  aim = $(".aim");
const spot = $(".focus"),
  band = spot.cloneNode(true);
band.classList.add("strip");
band.setAttribute("aria-hidden", "true");
spot.after(band);
const spotImage = spot.querySelector("img"),
  bandImage = band.querySelector("img");
let x = 0.5,
  y = 0.5,
  width,
  height,
  frame,
  drag;
function translate(el, dx, dy) {
  el.style.transform = "translate3d(" + dx + "px," + dy + "px,0)";
}
function paintFocus() {
  frame = null;
  const dx = (x - 0.5) * width,
    dy = (y - 0.5) * height;
  translate(spot, dx, dy);
  translate(spotImage, -dx, -dy);
  translate(band, 0, dy);
  translate(bandImage, 0, -dy);
  translate(aim, dx, dy);
}
new ResizeObserver(([entry]) => {
  ({ width, height } = entry.contentRect);
  paintFocus();
}).observe(canvas);
function point(a, b) {
  x = clamp(a);
  y = clamp(b);
  if (!frame) frame = requestAnimationFrame(paintFocus);
}
function moveFocus(e) {
  if (drag?.id !== e.pointerId) return;
  point(
    (e.clientX - drag.rect.left) / drag.rect.width,
    (e.clientY - drag.rect.top) / drag.rect.height,
  );
}
canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || canvas.classList.contains("uniform"))
    return;
  canvas.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    rect: canvas.getBoundingClientRect(),
    startX: e.clientX,
    active: e.pointerType !== "touch" || e.target === aim,
  };
  if (drag.active) moveFocus(e);
};
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  // Leave vertical swipes to the browser unless the user picked up the ring.
  if (!drag.active && Math.abs(e.clientX - drag.startX) < 8) return;
  drag.active = true;
  moveFocus(e);
};
canvas.onpointerup = moveFocus;
canvas.onlostpointercapture = () => {
  drag = null;
};
canvas.onkeydown = (e) => {
  if (
    !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"].includes(e.key)
  )
    return;
  e.preventDefault();
  if (e.key === "Home") point(0.5, 0.5);
  else
    point(
      x + 0.04 * ((e.key === "ArrowRight") - (e.key === "ArrowLeft")),
      y + 0.04 * ((e.key === "ArrowDown") - (e.key === "ArrowUp")),
    );
};
all(".modes button").forEach((b, i) => {
  b.onclick = () => {
    pressed(".modes button", i);
    canvas.className = "canvas " + ["spot", "band", "uniform"][i];
    canvas.tabIndex = i === 2 ? -1 : 0;
  };
});

const range = $("#strength"),
  captures = all(".captures img");
const stops = captures.map((img) => Number(img.dataset.strength));
function strength() {
  const value = range.valueAsNumber;
  $("output").textContent = value + " px";
  range.setAttribute("aria-valuetext", value + " pixels");
  // Blend only neighboring captures, with the lower one fully opaque.
  const upper = stops.findIndex((n) => n >= value);
  const lower = value === stops[upper] ? upper : upper - 1;
  captures.forEach((img, i) => {
    if (i === lower) img.style.opacity = 1;
    else if (i === upper)
      img.style.opacity =
        (value - stops[lower]) / (stops[upper] - stops[lower]);
    else img.style.opacity = 0;
  });
}
range.oninput = strength;
strength();

// Median blur command durations in ms, from Examples/Glass/Measurements.
// Keep more precision than the labels when computing time saved.
const timings = [
  { hb: 2.152520833, mps: 3.287 },
  { hb: 1.247041655, mps: 1.494416676 },
];
let device = 0,
  rate = 120;
function showBudget() {
  const { hb, mps } = timings[device];
  const interval = 1000 / rate;
  const saved = mps - hb;
  $("#speed").textContent = saved.toFixed(2) + " ms";
  $("#percent").textContent = ((100 * saved) / mps).toFixed(1) + "%";
  $("#interval").textContent = interval.toFixed(2) + " ms per frame";
  $("#share").textContent = ((100 * saved) / interval).toFixed(1) + "%";
  $("#hb").textContent = hb.toFixed(3) + " ms";
  $("#mps").textContent = mps.toFixed(3) + " ms";
  $(".meter i").style.transform = "scaleX(" + hb / interval + ")";
  $(".gray i").style.transform = "scaleX(" + mps / interval + ")";
}
all(".devices button").forEach((button, i) => {
  button.onclick = () => {
    pressed(".devices button", i);
    device = i;
    showBudget();
  };
});
all(".rates button").forEach((button, i) => {
  button.onclick = () => {
    pressed(".rates button", i);
    rate = i ? 60 : 120;
    showBudget();
  };
});
showBudget();

const snippets = [
  [$("#snippet").textContent, $("#usage").textContent],
  [
    "import HyperBlurMetal\n\nlet renderer = try HyperBlur.ImageRenderer()\nlet result = try await renderer.render(photo,\n    effect: .tiltShift(center: 0.5, slope: 0.15, strength: 48)\n)",
    "The focus line uses normalized coordinates. Strength is in source pixels.",
  ],
  [
    "import HyperBlurMetal\n\nlet blur = try HyperBlur(device: device)\nlet plan = try blur.plan(width: input.width,\n    height: input.height, strength: 32)\n\n// Every frame, on the same serial queue\ntry plan.encode(command, from: input, to: output)",
    "Use distinct BGRA8Unorm textures. Commit the command buffer in your renderer.",
  ],
];
let active = 0;
function code(i) {
  active = i;
  pressed(".tabs button", i);
  const [text, hint] = snippets[i];
  $("#snippet").innerHTML = text
    .replace(/\b(import|try|let|await)\b/g, "<b>$1</b>")
    .replace(
      /\b(HyperBlurMetal|HyperBlur|ImageRenderer|[0-9.]+)\b/g,
      "<i>$1</i>",
    );
  $("#snippet").parentElement.scrollLeft = 0;
  $("#usage").textContent = hint;
}
all(".tabs button").forEach((b, i) => (b.onclick = () => code(i)));
code(0);
let timer;
function notice(s) {
  clearTimeout(timer);
  const toast = $(".toast");
  toast.textContent = s;
  toast.classList.add("on");
  timer = setTimeout(() => toast.classList.remove("on"), 2300);
}
$(".address input").onclick = (e) => e.target.select();
all("[data-copy]").forEach(
  (btn) =>
    (btn.onclick = async () => {
      const url = btn.dataset.copy === "url";
      const content = url ? $(".address input").value : snippets[active][0];
      try {
        await navigator.clipboard.writeText(content);
        notice(url ? "Package URL copied" : "Swift example copied");
      } catch {
        if (url) $(".address input").select();
        else getSelection().selectAllChildren($("#snippet"));
        notice("Selected for manual copy");
      }
    }),
);
