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
new IntersectionObserver(
  ([entry], observer) => {
    if (!entry.isIntersecting) return;
    warmNeighbors();
    observer.disconnect();
  },
  { rootMargin: "240px" },
).observe(phone);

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
    $(".deviceArea").scrollIntoView({ block: "center" });
  };
  $(".thumbs").append(item);
}
all("[data-gallery]").forEach((b) => (b.onclick = () => dialog.showModal()));
$(".dialogTop button").onclick = () => dialog.close();
const movie = $(".movie"),
  video = $(".movie video");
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
// The two traces have the same source frames in the same order.
const workloads = ["band", "iris", "three", "hd"];
function statistic(samples, tail = false) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  return tail
    ? sorted[Math.ceil(0.95 * sorted.length) - 1]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}
const ms = (n) => (Math.round(n * 1000) / 1000).toFixed(3) + " ms";
const saving = (a, b) => (100 * (1 - a / b)).toFixed(1) + "%";
function bindOptions(group, select) {
  all(group + " button").forEach((button, i) => {
    button.onclick = () => {
      pressed(group + " button", i);
      select(i);
    };
  });
}

function setupComparison() {
  // Mean absolute error from the complete M3 outputs in Examples/Focus/Export.
  const samples = [
    {
      name: "band",
      label: "Alpine tilt shift",
      error: [0.400879896, 0.472173944],
      point: [0.44, 0.235],
    },
    {
      name: "iris",
      label: "Tokyo iris",
      error: [0.454306155, 0.548299427],
      point: [0.775, 0.47],
    },
    {
      name: "pattern",
      label: "Fine pattern",
      error: [0.959844863, 2.096965425],
      point: [0.49, 0.43],
    },
    {
      name: "edge",
      label: "Hard edge",
      error: [0.033639503, 0.026799218],
      point: [0.5, 0.29],
    },
  ];
  const panels = all(".viewport"),
    figures = all(".pair figure");
  const planes = panels.map((panel) => {
    const plane = document.createElement("span");
    plane.className = "plane";
    panel.prepend(plane);
    plane.append(panel.querySelector("img"));
    return plane;
  });
  const pair = $(".pair"),
    feedback = $("#loadState"),
    magnifications = [1, 4, 12];
  let scene = 0,
    error = false,
    zoom = 1,
    pos = [0.5, 0.5],
    last = "band-preview",
    seq = 0;
  let gesture, panFrame;
  function describe() {
    const preset = samples[scene],
      showTime = !error && !!timings[preset.name];
    const values = showTime
      ? timings[preset.name].map((v) => statistic(v))
      : preset.error;
    const [a, b] = values;
    const high = Math.max(a, b),
      low = Math.min(a, b);
    figures.forEach((el, i) => {
      el.querySelector(".metric").textContent = showTime
        ? "Median GPU time"
        : "Mean RGB error";
      el.querySelector("strong").textContent = showTime
        ? ms(values[i])
        : values[i].toFixed(3);
      el.querySelector(".track i").style.transform =
        "scaleX(" + values[i] / high + ")";
    });
    const score = document.createElement("strong");
    score.textContent =
      saving(low, high) + (showTime ? " less GPU time" : " lower mean error");
    $("#comparisonResult").replaceChildren(
      score,
      a < b ? " with HyperBlur" : " with MPS Pyramid",
    );
    $("#provenance").textContent = showTime
      ? "iPhone 16 Pro · 4K · 6 blur levels"
      : "Apple M3 · 4K · Direct Gaussian reference";
    $("#explore").textContent = error
      ? "Brighter pixels show larger errors. Values cover the full image."
      : zoom > 1
        ? "Drag to pan. Tap to reset."
        : "Tap to zoom both images. Choose Error ×32 to reveal differences.";
    pair.classList.toggle("zoomed", zoom > 1);
  }
  const bounds = () => {
    const rect = panels[0].getBoundingClientRect();
    const w = (rect.height * 16) / 9,
      h = rect.height;
    return { w, h, ratio: rect.width / w };
  };
  function transform(animate = false) {
    const { w, h, ratio } = bounds();
    const limit = [ratio / (2 * zoom), 0.5 / zoom];
    pos = pos.map((v, i) => Math.max(limit[i], Math.min(1 - limit[i], v)));
    const move =
      "translate3d(" +
      w * (ratio / 2 - pos[0] * zoom) +
      "px," +
      h * (0.5 - pos[1] * zoom) +
      "px,0) scale(" +
      zoom +
      ")";
    for (const plane of planes) {
      plane.style.transition = animate
        ? "transform .36s cubic-bezier(.2,.7,.2,1)"
        : "none";
      plane.style.transform = move;
    }
  }
  new ResizeObserver(() => transform()).observe(panels[0]);

  // Never show two different scenes or two different resolutions together.
  async function refresh() {
    const id = ++seq;
    const preset = samples[scene];
    const suffix = (error ? "-error" : "") + (zoom === 1 ? "-preview" : "");
    const key = preset.name + suffix;
    if (key === last) {
      feedback.textContent = "";
      describe();
      return;
    }
    const imgs = ["hyper", "mps"].map((method, i) => {
      const img = new Image();
      img.className = "capture";
      img.alt =
        preset.label +
        " · " +
        (i ? "MPS Pyramid" : "HyperBlur") +
        (error ? " · amplified absolute error" : "");
      img.src =
        "assets/compare/" + preset.name + "-" + method + suffix + ".webp";
      return img;
    });
    feedback.textContent = zoom > 1 ? "Loading 4K pair…" : "Loading pair…";
    try {
      await Promise.all(imgs.map((img) => img.decode()));
    } catch {
      if (id !== seq) return;
      feedback.textContent =
        "Couldn’t load this pair. Tap the option again to retry.";
      return;
    }
    if (id !== seq) return;
    planes.forEach((plane, i) => {
      const old = plane.lastElementChild;
      plane.append(imgs[i]);
      if (motion.matches) old.remove();
      else
        imgs[i].animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 240,
        }).onfinish = () => old.remove();
    });
    last = key;
    feedback.textContent = "";
    describe();
  }
  function magnify(level, at) {
    if (level === 1) pos = [0.5, 0.5];
    else if (at) pos = at;
    else if (zoom === 1) pos = samples[scene].point;
    zoom = level;
    pair.classList.toggle("zoomed", zoom > 1);
    pressed(".magnify button", magnifications.indexOf(zoom));
    transform(true);
    refresh();
  }
  bindOptions(".scenes", (i) => {
    if (scene !== i) {
      scene = i;
      if (zoom > 1) pos = samples[i].point;
      else pos = [0.5, 0.5];
      transform(true);
      if (i < 2) selectWorkload(i);
    }
    refresh();
  });
  bindOptions(".views", (i) => {
    error = !!i;
    refresh();
  });
  bindOptions(".magnify", (i) => magnify(magnifications[i]));
  function pan(next) {
    pos = next;
    if (!panFrame)
      panFrame = requestAnimationFrame(() => {
        panFrame = null;
        transform();
      });
  }
  for (const panel of panels) {
    panel.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      panel.setPointerCapture(e.pointerId);
      gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        start: pos,
        ...bounds(),
      };
    };
    panel.onpointermove = (e) => {
      const r = panel.getBoundingClientRect();
      pair.style.setProperty("--px", e.clientX - r.left + "px");
      pair.style.setProperty("--py", e.clientY - r.top + "px");
      pair.classList.toggle("pointing", e.pointerType === "mouse");
      if (gesture?.id !== e.pointerId) return;
      const dx = e.clientX - gesture.x,
        dy = e.clientY - gesture.y;
      if (Math.hypot(dx, dy) < 5 && !gesture.moved) return;
      gesture.moved = true;
      pan([
        gesture.start[0] - dx / (gesture.w * zoom),
        gesture.start[1] - dy / (gesture.h * zoom),
      ]);
    };
    panel.onpointerleave = () => pair.classList.remove("pointing");
    panel.onpointercancel = () => {
      gesture = null;
    };
    panel.onpointerup = (e) => {
      if (gesture?.id !== e.pointerId) return;
      if (!gesture.moved) {
        const rect = panel.querySelector(".plane").getBoundingClientRect();
        const x = (e.clientX - rect.x) / rect.width;
        const y = (e.clientY - rect.y) / rect.height;
        magnify(zoom > 1 ? 1 : 4, [x, y]);
      }
      gesture = null;
    };
    panel.onclick = (e) => {
      if (e.detail === 0) magnify(zoom > 1 ? 1 : 4);
    };
    panel.onkeydown = (e) => {
      if (e.key === "Escape" || e.key === "Home") {
        magnify(1);
        return;
      }
      const arrows = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      if (!arrows[e.key]) return;
      e.preventDefault();
      pan(pos.map((v, i) => v + (arrows[e.key][i] * 0.1) / zoom));
    };
  }
  describe();
}

let workload = 0,
  tail = false;
function inspectFrame() {
  const frame = $("#sample"),
    n = frame.valueAsNumber - 1;
  const [hb, mps] = timings[workloads[workload]].map((values) => ms(values[n]));
  $("#frameH").textContent = hb;
  $("#frameM").textContent = mps;
  $("#frameNo").textContent = "Frame " + (n + 1);
  frame.setAttribute(
    "aria-valuetext",
    "Frame " + (n + 1) + ", HyperBlur " + hb + ", MPS Pyramid " + mps,
  );
  $(".trace i").style.left = (n / 239) * 100 + "%";
}
function selectWorkload(index) {
  workload = index;
  pressed(".workloads button", index);
  const sets = timings[workloads[index]];
  const [hb, mps] = sets.map((s) => statistic(s, tail));
  $("#hb").textContent = ms(hb);
  $("#mps").textContent = ms(mps);
  $("#percent").textContent = saving(hb, mps);
  $("#headroom").textContent =
    ms(mps - hb) +
    (tail ? " saved at the 95th percentile" : " saved at the median");
  for (const [i, key] of ["H", "M"].entries()) {
    const points = sets[i].map((v, j) =>
      [(j * 960) / 239, 149 - (v * 148) / 5].map((n) => n.toFixed(2)).join(","),
    );
    $("#line" + key).setAttribute("d", "M" + points.join("L"));
    all(".meter i")[i].style.transform =
      "scaleX(" + statistic(sets[i], tail) / 5 + ")";
  }
  inspectFrame();
}
bindOptions(".workloads", selectWorkload);
bindOptions(".statistics", (i) => {
  tail = !!i;
  selectWorkload(workload);
});
$("#sample").oninput = inspectFrame;
selectWorkload(0);
setupComparison();

function setupMotion() {
  const film = $("#pairedMovie"),
    control = $(".movieControl"),
    scrub = $("#scrub"),
    split = $("#split");
  const frame = $("#motionFrame"),
    ctx = frame.getContext("2d");
  const { width: w, height: h } = frame;
  let playing = false,
    tick,
    interacted = false,
    visible = false;
  const poster = new Image();
  poster.onload = paint;
  function paint() {
    const source = film.readyState >= 2 ? film : poster;
    if (source === poster && !poster.naturalWidth) return;
    const cut = Math.round((w * split.valueAsNumber) / 100);
    if (cut) ctx.drawImage(source, 0, 0, cut, h, 0, 0, cut, h);
    if (cut < w)
      ctx.drawImage(source, w + cut, 0, w - cut, h, cut, 0, w - cut, h);
    if (source === poster) return;
    const number = Math.min(179, Math.floor(film.currentTime * 30 + 0.0001));
    if (!film.paused) scrub.value = number;
    $("#counter").textContent = String(number + 1).padStart(3, "0") + " / 180";
  }
  function updateSplit() {
    $(".divider").style.left = split.value + "%";
    split.setAttribute("aria-valuetext", split.value + "% HyperBlur");
    paint();
  }
  function draw() {
    if (!playing) return;
    paint();
    tick = film.requestVideoFrameCallback
      ? film.requestVideoFrameCallback(draw)
      : requestAnimationFrame(draw);
  }
  function playback(active) {
    if (tick !== undefined) {
      if (film.cancelVideoFrameCallback) film.cancelVideoFrameCallback(tick);
      else cancelAnimationFrame(tick);
    }
    playing = active;
    control.setAttribute(
      "aria-label",
      active ? "Pause focus pull" : "Play focus pull",
    );
    control
      .querySelector("use")
      .setAttribute("href", active ? "#stop" : "#start");
    if (active) draw();
  }
  const play = () => film.play().catch(() => playback(false));
  film.onplay = () => playback(true);
  film.onpause = () => playback(false);
  film.onloadeddata = film.onseeked = paint;
  film.onerror = () => {
    $("#movieNote").textContent = "Video unavailable. Reload to try again.";
  };
  control.onclick = () => {
    interacted = true;
    if (film.paused) play();
    else film.pause();
  };
  split.oninput = updateSplit;
  scrub.oninput = () => {
    interacted = true;
    film.pause();
    film.currentTime = (scrub.valueAsNumber + 0.1) / 30;
  };
  function automatic() {
    if (!visible || document.hidden || dialog.open || movie.open) film.pause();
    else if (!motion.matches && !interacted && !navigator.connection?.saveData)
      play();
  }
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      poster.src = "assets/compare/focus.jpg";
      if (!navigator.connection?.saveData) film.preload = "auto";
      observer.disconnect();
    },
    { rootMargin: "180px" },
  ).observe(frame);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.4;
      automatic();
    },
    { threshold: [0, 0.4] },
  ).observe(frame);
  motion.addEventListener("change", () => {
    if (motion.matches) film.pause();
  });
  document.addEventListener("visibilitychange", automatic);
  const dialogs = new MutationObserver(automatic);
  for (const d of [dialog, movie])
    dialogs.observe(d, { attributes: true, attributeFilter: ["open"] });
  updateSplit();
}
setupMotion();
function updateHeader() {
  header.classList.toggle("dark", scrollY > 48);
}
addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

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
  $(".copy output").textContent = value + " px";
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

const snippets = [
  [$("#snippet").textContent, $("#usage").textContent],
  [
    "import HyperBlurMetal\n\nlet renderer = try HyperBlur.ImageRenderer()\nlet result = try await renderer.render(photo,\n    effect: .masked(maskImage, strength: 60)\n)",
    "A grayscale CGImage controls focus. Black stays sharp and white gets the full blur.",
  ],
  [
    "import HyperBlurMetal\n\nlet blur = try HyperBlur(device: device)\nlet plan = try blur.variablePlan(\n    width: input.width, height: input.height\n)\n\n// Every frame, on the same serial queue\ntry plan.encode(command, from: input,\n    mask: .texture(mask), into: pass)",
    "Use a BGRA8Unorm source and render pass. Reuse the plan on one serial queue.",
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
