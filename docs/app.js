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
  phone = $(".display"),
  screenImage = $(".screen");
function choose(i, raw = false) {
  current = (i + scenes.length) % scenes.length;
  original = raw;
  const [image, name, artwork, description] = scenes[current];
  const ticket = ++request;
  const next = assets(raw ? image + "-source" : image);
  const preload = new Image();
  preload.onload = () => {
    if (ticket !== request) return;
    screenImage.src = next;
    screenImage.alt = raw ? name + " without blur" : description;
    const landscape = $(".scenery img");
    if (landscape.getAttribute("src") !== assets(artwork)) {
      const img = new Image();
      const haze = new Image();
      haze.className = "haze";
      haze.alt = "";
      haze.src = assets(artwork + (artwork === "tokyo_neon" ? "-40" : "-48"));
      img.alt = "";
      img.src = assets(artwork);
      img.onload = () => {
        if (scenes[current][2] === artwork)
          $(".scenery").replaceChildren(img, haze);
      };
    }
    $("#sceneName").textContent = name;
    $("#sceneCount").textContent =
      String(current + 1).padStart(2, "0") + " / 10";
    phone.setAttribute("aria-pressed", raw);
    phone.setAttribute(
      "aria-label",
      raw ? "Show " + name : "Disable blur for " + name,
    );
  };
  preload.onerror = () => notice("Image unavailable. Try again.");
  preload.src = next;
}
$(".prev").onclick = () => choose(current - 1);
$(".next").onclick = () => choose(current + 1);
let finger;
phone.onpointerdown = (e) => {
  finger = [e.clientX, e.clientY];
  phone.setPointerCapture(e.pointerId);
};
phone.onpointercancel = () => {
  finger = null;
};
let swiped = false;
phone.onpointerup = (e) => {
  swiped = false;
  if (!finger) return;
  const dx = e.clientX - finger[0],
    dy = e.clientY - finger[1];
  if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
    swiped = true;
    choose(current + (dx < 0 ? 1 : -1));
  }
  finger = null;
};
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
    if (innerWidth > 700) window.scrollTo({ top: 0 });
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
  stage = $(".fixedStage");
let selected = -1;
function setStep(index) {
  if (index === selected) return;
  $("#stepTitle").textContent = [
    "Start with a texture.",
    "Blur it once.",
    "Share it across panels.",
  ][index];
  pressed(".steps button", index);
  selected = index;
}
function positionTiles() {
  const scene = $(".photo");
  all(".tilePhoto").forEach((img) => {
    const tile = img.parentElement;
    Object.assign(img.style, {
      width: scene.clientWidth + "px",
      height: scene.clientHeight + "px",
      left: -tile.offsetLeft + "px",
      top: -tile.offsetTop + "px",
    });
  });
}
new ResizeObserver(positionTiles).observe($(".photo"));
function update() {
  header.classList.toggle("dark", scrollY > 48);
  const bounds = story.getBoundingClientRect();
  if (!motion.matches) {
    const t = clamp(
      -bounds.top / Math.max(1, bounds.height - stage.offsetHeight),
    );
    const index = t < 0.26 ? 0 : t < 0.68 ? 1 : 2;
    setStep(index);
    $(".soft").style.opacity =
      clamp((t - 0.13) / 0.25) * clamp((0.79 - t) / 0.2);
    $(".travel").style.opacity = index === 2 ? 1 : 0;
  } else if (selected === -1) setStep(0);
}
all(".steps button").forEach(
  (button, i) =>
    (button.onclick = () => {
      if (motion.matches) {
        setStep(i);
        $(".soft").style.opacity = i === 1 ? 1 : 0;
        $(".travel").style.opacity = i === 2 ? 1 : 0;
      } else {
        window.scrollTo({
          top:
            scrollY +
            story.getBoundingClientRect().top +
            [0.04, 0.46, 0.94][i] * (story.offsetHeight - stage.offsetHeight),
        });
      }
    }),
);
let queued = false;
function deferUpdate() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }
}
addEventListener("scroll", deferUpdate, { passive: true });
addEventListener("resize", deferUpdate);
motion.addEventListener("change", deferUpdate);
positionTiles();
update();
// Composite exported sharp and blurred layers. Metal itself runs in the native apps.
const canvas = $(".canvas");
let x = 0.5,
  y = 0.5;
function point(a, b) {
  x = clamp(a);
  y = clamp(b);
  canvas.style.setProperty("--x", x * 100 + "%");
  canvas.style.setProperty("--y", y * 100 + "%");
}
function drag(e) {
  if (canvas.classList.contains("uniform")) return;
  const r = canvas.getBoundingClientRect();
  point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
}
canvas.onpointerdown = (e) => {
  if (!canvas.classList.contains("uniform")) {
    canvas.setPointerCapture(e.pointerId);
    drag(e);
  }
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) drag(e);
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
all(".modes button").forEach(
  (b, i) =>
    (b.onclick = () => {
      pressed(".modes button", i);
      canvas.className = "canvas " + ["spot", "band", "uniform"][i];
      canvas.tabIndex = i === 2 ? -1 : 0;
    }),
);
function strength() {
  const range = $("#strength"),
    value = [12, 24, 40, 64, 80][range.value];
  $("output").textContent = value + " px";
  range.setAttribute("aria-valuetext", value + " pixels");
  $(".mask").src = assets("tokyo_neon-" + value);
}
$("#strength").oninput = strength;
strength();
const chart = $(".chart");
if (!motion.matches) {
  chart.classList.add("waiting");
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        chart.classList.remove("waiting");
        observer.disconnect();
      }
    },
    { threshold: 0.25 },
  );
  observer.observe(chart);
}
all(".devices button").forEach(
  (b, i) =>
    (b.onclick = () => {
      pressed(".devices button", i);
      const [hb, mps] = i ? [1.247, 1.494] : [2.153, 3.287];
      const percent = (100 * hb) / mps;
      $("#hb").textContent = hb.toFixed(3) + " ms";
      $("#mps").textContent = mps.toFixed(3) + " ms";
      $(".meter i").style.width = percent + "%";
      $("#speed").innerHTML =
        (100 - percent).toFixed(1) + "% less<br>GPU time.";
    }),
);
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
