let selectedFile = null;
let engineReady = false;
let isProcessing = false;
let ffmpeg = null;
let enginePromise = null;
let downloadUrl = null;

const statusBadge = document.getElementById("engine-status");
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const browseBtn = document.getElementById("browse-btn");
const fileLabel = document.getElementById("file-label");
const modeSelect = document.getElementById("mode-select");
const convertBtn = document.getElementById("convert-btn");
const progressContainer = document.getElementById("progress-container");
const progressFill = document.getElementById("progress-fill");
const progressText = document.getElementById("progress-text");
const progressPercent = document.getElementById("progress-percent");
const resultBox = document.getElementById("result-box");
const resultStats = document.getElementById("result-stats");
const downloadLink = document.getElementById("download-link");
const errorMessage = document.getElementById("error-message");
const trimStartInput = document.getElementById("trim-start");
const trimEndInput = document.getElementById("trim-end");

function loadFFmpeg() {
  if (engineReady) return Promise.resolve();
  if (enginePromise) return enginePromise;

  if (!window.FFmpegWASM?.FFmpeg) {
    const error = new Error(
      "The FFmpeg library is missing. Check that ffmpeg.min.js is in the js folder.",
    );
    setEngineError(error.message);
    return Promise.reject(error);
  }

  statusBadge.classList.remove("error");
  statusBadge.classList.remove("ready");
  statusBadge.textContent = "Loading video engine for the first time…";
  enginePromise = (async () => {
    ffmpeg = new window.FFmpegWASM.FFmpeg();
    ffmpeg.on("log", ({ message }) => console.log("[FFmpeg]", message));
    ffmpeg.on("progress", ({ progress }) => {
      const percent = Math.min(99, Math.max(0, Math.round(progress * 100)));
      progressFill.style.width = `${percent}%`;
      progressPercent.textContent = `${percent}%`;
    });

    const folder = new URL("../", window.location.href);
    await ffmpeg.load({
      coreURL: new URL("js/ffmpeg-core.js", folder).href,
      wasmURL: new URL("assets/ffmpeg-core.wasm", folder).href,
    });
    engineReady = true;
    statusBadge.textContent = "Engine ready · files stay on your device";
    statusBadge.classList.add("ready");
    updateConvertButton();
  })().catch((error) => {
    console.error("FFmpeg initialization failed:", error);
    enginePromise = null;
    setEngineError(
      `Could not start the local media engine. ${error?.message || "Check that all FFmpeg files are in the website folder."}`,
    );
    throw error;
  });
  return enginePromise;
}

function setEngineError(message) {
  statusBadge.textContent = "Engine could not start";
  statusBadge.classList.add("error");
  errorMessage.textContent = message;
  errorMessage.classList.remove("hidden");
}

function updateConvertButton() {
  convertBtn.disabled = !selectedFile || !engineReady || isProcessing;
  if (isProcessing) convertBtn.textContent = "Processing…";
  else if (!selectedFile) convertBtn.textContent = "Choose a file to start";
  else if (!engineReady) convertBtn.textContent = "Media engine is loading…";
  else
    convertBtn.textContent =
      modeSelect.value === "mp3" ? "Extract MP3" : "Start processing";
}

browseBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) handleFileSelect(file);
  fileInput.value = "";
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () =>
  dropZone.classList.remove("dragover"),
);
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragover");
  const file = event.dataTransfer?.files?.[0];
  if (file) handleFileSelect(file);
});

function handleFileSelect(file) {
  if (isProcessing) return;
  selectedFile = file;
  window.VideoTrimmer.setFile(file);
  const size = formatBytes(file.size);
  fileLabel.textContent = `${file.name} · ${size}`;
  resultBox.classList.add("hidden");
  errorMessage.classList.add("hidden");
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = null;
  updateConvertButton();
  loadFFmpeg().catch(() => {});
}

modeSelect.addEventListener("change", () => {
  if (selectedFile && !isProcessing) {
    convertBtn.textContent =
      modeSelect.value === "mp3" ? "Extract MP3" : "Start processing";
  }
});

convertBtn.addEventListener("click", async () => {
  if (!selectedFile || !engineReady || !ffmpeg || isProcessing) return;

  const mode = modeSelect.value;
  let startSeconds;
  let endSeconds;
  try {
    startSeconds = parseTime(trimStartInput.value, 0);
    endSeconds = parseTime(trimEndInput.value, null);
    if (endSeconds !== null && endSeconds <= startSeconds) {
      throw new Error("End time must be later than start time.");
    }
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.classList.remove("hidden");
    return;
  }

  const processingFile = selectedFile;
  isProcessing = true;
  updateConvertButton();
  resultBox.classList.add("hidden");
  errorMessage.classList.add("hidden");
  progressContainer.classList.remove("hidden");
  progressFill.style.width = "0%";
  progressPercent.textContent = "0%";
  progressText.textContent = "Preparing your file…";

  const extension = processingFile.name.includes(".")
    ? processingFile.name
        .split(".")
        .pop()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
    : "mp4";
  const inputName = `input.${extension || "mp4"}`;
  const outputName =
    mode === "mp3" ? "quickshrink-audio.mp3" : "quickshrink-video.mp4";
  const inputMB = processingFile.size / (1024 * 1024);
  const seekArgs = startSeconds > 0 ? ["-ss", String(startSeconds)] : [];
  const durationArgs =
    endSeconds === null ? [] : ["-t", String(endSeconds - startSeconds)];

  const command =
    mode === "mp3"
      ? [
          ...seekArgs,
          "-i",
          inputName,
          ...durationArgs,
          "-vn",
          "-acodec",
          "libmp3lame",
          "-q:a",
          "4",
          outputName,
        ]
      : [
          ...seekArgs,
          "-i",
          inputName,
          ...durationArgs,
          "-vf",
          mode === "heavy"
            ? "scale='min(854,iw)':-2"
            : "scale='min(1280,iw)':-2",
          "-c:v",
          "libx264",
          "-crf",
          mode === "heavy" ? "32" : "28",
          "-preset",
          "ultrafast",
          "-threads",
          "1",
          "-c:a",
          "aac",
          "-b:a",
          mode === "heavy" ? "96k" : "128k",
          "-movflags",
          "+faststart",
          outputName,
        ];

  try {
    progressText.textContent = "Reading file into browser memory…";
    await ffmpeg.writeFile(
      inputName,
      new Uint8Array(await processingFile.arrayBuffer()),
    );
    progressText.textContent =
      mode === "mp3" ? "Extracting audio…" : "Encoding on this device…";
    await ffmpeg.exec(command);

    const data = await ffmpeg.readFile(outputName);
    const mime = mode === "mp3" ? "audio/mpeg" : "video/mp4";
    const blob = new Blob([data], { type: mime });
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(blob);

    const baseName = processingFile.name.replace(/\.[^/.]+$/, "");
    const suffix = mode === "mp3" ? "mp3" : mode === "heavy" ? "small" : "fast";
    downloadLink.href = downloadUrl;
    downloadLink.download = `${baseName}_${suffix}.${mode === "mp3" ? "mp3" : "mp4"}`;
    const difference =
      inputMB > 0 ? Math.round((1 - blob.size / processingFile.size) * 100) : 0;
    resultStats.textContent =
      difference > 0
        ? `${formatBytes(blob.size)} · about ${difference}% smaller than the original.`
        : `${formatBytes(blob.size)} · the output is larger than the original with these settings.`;
    resultBox.classList.remove("hidden");
    progressFill.style.width = "100%";
    progressPercent.textContent = "100%";
    progressText.textContent = "Finished";
  } catch (error) {
    console.error("Media processing failed:", error);
    errorMessage.textContent = `Could not process this file. Try a shorter clip or another format. ${error?.message || ""}`;
    errorMessage.classList.remove("hidden");
  } finally {
    await safeDelete(inputName);
    await safeDelete(outputName);
    progressContainer.classList.add("hidden");
    isProcessing = false;
    updateConvertButton();
  }
});

async function safeDelete(path) {
  try {
    await ffmpeg?.deleteFile(path);
  } catch {
    /* It may not have been written. */
  }
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseTime(value, emptyValue) {
  const text = value.trim();
  if (!text) return emptyValue;
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);

  const parts = text.split(":");
  if (
    parts.length < 2 ||
    parts.length > 3 ||
    parts.some(
      (part, index) =>
        !(index === parts.length - 1 ? /^\d+(?:\.\d+)?$/ : /^\d+$/).test(part),
    )
  ) {
    throw new Error("Enter time as HH:MM:SS, MM:SS, or a number of seconds.");
  }
  const numbers = parts.map(Number);
  const seconds = numbers[numbers.length - 1];
  const minutes = numbers.length === 3 ? numbers[1] : numbers[0];
  if (seconds >= 60 || (numbers.length === 3 && minutes >= 60)) {
    throw new Error("In a time value, minutes and seconds must be below 60.");
  }
  if (numbers.length === 3) return numbers[0] * 3600 + minutes * 60 + seconds;
  return minutes * 60 + seconds;
}
