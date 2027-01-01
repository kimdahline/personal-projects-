// Local video preview and visual trim controls. No files leave the browser.
window.VideoTrimmer = (() => {
  const byId = (id) => document.getElementById(id);
  const panel = byId("video-trimmer");
  const video = byId("trim-video");
  const timeline = byId("trim-timeline");
  const frames = byId("trim-frames");
  const selection = byId("trim-selection");
  const playhead = byId("trim-playhead");
  const left = byId("trim-left");
  const right = byId("trim-right");
  const startField = byId("trim-start");
  const endField = byId("trim-end");
  const clock = byId("trim-clock");
  const note = byId("trim-preview-note");
  const previewButton = byId("preview-selection");
  let url = null,
    duration = 0,
    start = 0,
    end = 0;
  let generation = 0,
    cancelFrames = null,
    drag = null,
    previewing = false;

  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  function timeText(value, precise = false) {
    const ms = Math.round(Math.max(0, value) * 1000);
    const seconds = Math.floor(ms / 1000);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor(seconds / 60) % 60;
    const s = seconds % 60;
    const pad = (n, length = 2) => String(n).padStart(length, "0");
    return `${h ? pad(h) + ":" : ""}${pad(m)}:${pad(s)}${precise ? "." + pad(ms % 1000, 3) : ""}`;
  }
  function draw() {
    if (!duration) return;
    const a = (100 * start) / duration,
      b = (100 * end) / duration;
    selection.style.left = `${a}%`;
    selection.style.width = `${b - a}%`;
    left.style.left = `${a}%`;
    right.style.left = `${b}%`;
    left.setAttribute("aria-valuemax", String(end));
    left.setAttribute("aria-valuenow", String(start));
    left.setAttribute("aria-valuetext", timeText(start, true));
    right.setAttribute("aria-valuemin", String(start));
    right.setAttribute("aria-valuemax", String(duration));
    right.setAttribute("aria-valuenow", String(end));
    right.setAttribute("aria-valuetext", timeText(end, true));
    updateClock();
  }
  function updateClock() {
    if (!duration) return;
    playhead.style.left = `${(100 * clamp(video.currentTime || 0, 0, duration)) / duration}%`;
    clock.textContent = `${timeText(video.currentTime || 0, true)} / ${timeText(duration, true)}`;
    byId("trim-length").textContent = timeText(end - start, true);
  }
  function writeFields() {
    startField.value = timeText(start, true);
    endField.value = timeText(end, true);
  }
  function seek(t) {
    if (duration) video.currentTime = clamp(t, 0, duration);
    updateClock();
  }
  function setHandle(which, value) {
    if (!duration) return;
    previewing = false;
    video.pause();
    const gap = Math.min(0.001, duration / 2);
    if (which === "start") start = clamp(value, 0, Math.max(0, end - gap));
    else end = clamp(value, Math.min(duration, start + gap), duration);
    writeFields();
    seek(which === "start" ? start : end);
    draw();
  }
  function positionTime(x) {
    const rect = timeline.getBoundingClientRect();
    return duration * clamp((x - rect.left) / (rect.width || 1), 0, 1);
  }
  for (const [element, which] of [
    [left, "start"],
    [right, "end"],
  ]) {
    element.addEventListener("pointerdown", (event) => {
      if (!duration || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      element.focus();
      drag = which;
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener("pointermove", (event) => {
      if (drag === which && element.hasPointerCapture(event.pointerId))
        setHandle(which, positionTime(event.clientX));
    });
    element.addEventListener("lostpointercapture", () => {
      drag = null;
    });
    element.addEventListener("keydown", (event) => {
      const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
      if (event.key in steps) {
        event.preventDefault();
        setHandle(
          which,
          (which === "start" ? start : end) +
            steps[event.key] * (event.shiftKey ? 1 : 0.1),
        );
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        setHandle(which, event.key === "Home" ? 0 : duration);
      }
    });
  }
  timeline.addEventListener("pointerdown", (event) => {
    if (!duration || event.button !== 0 || event.target.closest(".trim-handle"))
      return;
    previewing = false;
    video.pause();
    seek(positionTime(event.clientX));
  });
  for (const [field, which] of [
    [startField, "start"],
    [endField, "end"],
  ]) {
    field.addEventListener("change", () => {
      if (!duration) return;
      try {
        const value = parseTime(field.value, which === "start" ? 0 : duration);
        if (
          value < 0 ||
          value > duration ||
          (which === "start" ? value >= end : value <= start)
        )
          throw new Error();
        setHandle(which, value);
        note.textContent = "Drag the handles to choose the part to keep.";
      } catch {
        note.textContent =
          "Enter a time within the video, with the end after the start.";
        writeFields();
      }
    });
  }
  previewButton.addEventListener("click", async () => {
    if (!duration) return;
    if (previewing && !video.paused) {
      previewing = false;
      video.pause();
      return;
    }
    seek(start);
    previewing = true;
    try {
      await video.play();
    } catch {
      previewing = false;
    }
  });
  video.addEventListener("timeupdate", () => {
    if (previewing && video.currentTime >= end) {
      previewing = false;
      video.pause();
      seek(end);
    }
    updateClock();
  });
  video.addEventListener("pause", () => {
    previewing = false;
    previewButton.textContent = "▶ Preview selection";
  });
  video.addEventListener("play", () => {
    if (previewing) previewButton.textContent = "Ⅱ Pause selection";
  });
  video.addEventListener("ended", () => {
    previewing = false;
  });

  function makeFrames(source, length, token) {
    // A separate decoder keeps thumbnail seeking independent of the player.
    const decoder = document.createElement("video");
    decoder.muted = true;
    decoder.preload = "auto";
    decoder.playsInline = true;
    const count = 10;
    let index = 0,
      stopped = false,
      timer;
    const canvas = document.createElement("canvas");
    canvas.width = 144;
    canvas.height = 90;
    const ctx = canvas.getContext("2d");
    function stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      decoder.onloadeddata = decoder.onseeked = decoder.onerror = null;
      decoder.removeAttribute("src");
      decoder.load();
    }
    cancelFrames = stop;
    function arm() {
      clearTimeout(timer);
      timer = setTimeout(stop, 12000);
    }
    function capture() {
      if (stopped || token !== generation || !ctx) {
        stop();
        return;
      }
      try {
        const scale = Math.min(
          canvas.width / decoder.videoWidth,
          canvas.height / decoder.videoHeight,
        );
        const w = decoder.videoWidth * scale,
          h = decoder.videoHeight * scale;
        ctx.fillStyle = "#141a18";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(
          decoder,
          (canvas.width - w) / 2,
          (canvas.height - h) / 2,
          w,
          h,
        );
        const image = document.createElement("img");
        image.alt = "";
        image.src = canvas.toDataURL("image/jpeg", 0.72);
        frames.children[index].replaceChildren(image);
        index++;
        if (index >= count) {
          stop();
          return;
        }
        arm();
        decoder.currentTime = (length * (index + 0.5)) / count;
      } catch {
        stop();
      }
    }
    decoder.onloadeddata = () => {
      decoder.onloadeddata = null;
      arm();
      decoder.currentTime = (length * 0.5) / count;
    };
    decoder.onseeked = capture;
    decoder.onerror = stop;
    arm();
    decoder.src = source;
  }
  function clear() {
    generation++;
    cancelFrames?.();
    cancelFrames = null;
    previewing = false;
    video.pause();
    video.onloadedmetadata = video.onerror = null;
    video.removeAttribute("src");
    video.load();
    if (url) URL.revokeObjectURL(url);
    url = null;
    duration = start = end = 0;
    drag = null;
    frames.replaceChildren();
    panel.classList.add("hidden");
    startField.value = endField.value = "";
  }
  function setFile(file) {
    clear();
    const videoFile =
      file.type.startsWith("video/") ||
      /\.(mp4|mov|webm|m4v|avi|mkv|ogv|mpeg|mpg|3gp)$/i.test(file.name);
    if (!videoFile) return;
    const token = generation;
    url = URL.createObjectURL(file);
    panel.classList.remove("hidden");
    byId("trim-editor").classList.add("hidden");
    note.textContent = "Loading video preview…";
    video.onloadedmetadata = () => {
      if (token !== generation) return;
      if (
        !Number.isFinite(video.duration) ||
        video.duration <= 0 ||
        !video.videoWidth
      ) {
        note.textContent =
          "This video cannot be previewed in your browser. You can still enter trim times below.";
        return;
      }
      duration = end = video.duration;
      byId("trim-editor").classList.remove("hidden");
      note.textContent = "Drag the handles to choose the part to keep.";
      for (let i = 0; i < 10; i++) {
        const cell = document.createElement("span");
        frames.append(cell);
      }
      writeFields();
      draw();
      makeFrames(url, duration, token);
    };
    video.onerror = () => {
      if (token !== generation) return;
      byId("trim-editor").classList.add("hidden");
      note.textContent =
        "This video cannot be previewed in your browser. You can still enter trim times below.";
    };
    video.src = url;
  }
  return { setFile, clear };
})();
