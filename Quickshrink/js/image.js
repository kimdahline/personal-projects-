const input = document.getElementById("image-file");
const dropZone = document.getElementById("image-drop-zone");
const browseButton = document.getElementById("image-browse");
const fileLabel = document.getElementById("image-file-label");
const qualityInput = document.getElementById("image-quality");
const qualityValue = document.getElementById("quality-value");
const qualityHelp = document.getElementById("quality-help");
const widthInput = document.getElementById("image-width");
const formatSelect = document.getElementById("image-format");
const status = document.getElementById("image-status");
const error = document.getElementById("image-error");
const originalPreview = document.getElementById("original-preview");
const adjustedPreview = document.getElementById("adjusted-preview");
const originalPlaceholder = document.getElementById("original-placeholder");
const adjustedPlaceholder = document.getElementById("adjusted-placeholder");
const originalInfo = document.getElementById("original-info");
const adjustedInfo = document.getElementById("adjusted-info");
const download = document.getElementById("image-download");
const batchButton = document.getElementById("image-batch-button");

const MAX_BATCH_FILES = 20;
const MAX_BATCH_BYTES = 150 * 1024 * 1024;
const MAX_BATCH_OUTPUT_BYTES = 250 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 60_000_000;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
let selectedFiles = [];
let sourceFile = null;
let sourceBitmap = null;
let sourceUrl = null;
let resultUrl = null;
let downloadUrl = null;
let renderTimer = null;
let renderToken = 0;
let isBatchProcessing = false;

browseButton.addEventListener("click", () => input.click());
dropZone.addEventListener("click", (event) => {
  if (!event.target.closest("button") && !isBatchProcessing) input.click();
});
input.addEventListener("change", (event) => {
  const files = Array.from(event.target.files || []);
  if (files.length) handleFiles(files);
  input.value = "";
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  if (!isBatchProcessing) dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () =>
  dropZone.classList.remove("dragover"),
);
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragover");
  const files = Array.from(event.dataTransfer?.files || []);
  if (files.length && !isBatchProcessing) handleFiles(files);
});

qualityInput.addEventListener("input", () => {
  qualityValue.textContent = `${qualityInput.value}%`;
  scheduleRender();
});
widthInput.addEventListener("input", scheduleRender);
formatSelect.addEventListener("change", () => {
  const isPng = formatSelect.value === "image/png";
  qualityInput.disabled = isPng;
  qualityHelp.textContent = isPng
    ? "PNG is lossless; the quality setting does not apply."
    : "Higher quality usually means a larger file.";
  scheduleRender();
});
batchButton.addEventListener("click", processBatch);

async function handleFiles(files) {
  clearError();
  if (files.length > MAX_BATCH_FILES) {
    showError(`Choose up to ${MAX_BATCH_FILES} images at a time.`);
    return;
  }
  if (files.some((file) => !ALLOWED_TYPES.has(file.type))) {
    showError(
      "Use JPG, PNG or WebP images. Remove any other file types and try again.",
    );
    return;
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_BATCH_BYTES) {
    showError(
      "The selected images total more than 150 MB. Split them into a smaller batch to avoid using too much device memory.",
    );
    return;
  }

  selectedFiles = files;
  batchButton.classList.toggle("hidden", files.length < 2);
  batchButton.disabled = files.length < 2;
  batchButton.textContent =
    files.length > 1
      ? `Compress ${files.length} images into a ZIP`
      : "Compress selected images";
  download.classList.add("hidden");
  revokeOutputUrls();

  const previewLoaded = await loadImage(files[0]);
  if (!previewLoaded) {
    selectedFiles = [];
    batchButton.classList.add("hidden");
    batchButton.disabled = true;
    return;
  }
  if (files.length > 1) {
    fileLabel.textContent = `${files.length} images selected · ${formatBytes(totalBytes)} total`;
    status.textContent = `${files.length} images selected. Preview shows the first; these settings will apply to all.`;
  }
}

async function loadImage(file) {
  clearError();
  const nextSourceUrl = URL.createObjectURL(file);
  try {
    const bitmap = await decodeImage(file, nextSourceUrl);
    if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) {
      bitmap.close?.();
      URL.revokeObjectURL(nextSourceUrl);
      showError(
        "This image is very large for a browser tab. Try resizing a smaller copy first.",
      );
      return false;
    }
    sourceBitmap?.close?.();
    sourceBitmap = bitmap;
    sourceFile = file;
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceUrl = nextSourceUrl;
    originalPreview.src = sourceUrl;
    originalPreview.classList.remove("hidden");
    originalPlaceholder.classList.add("hidden");
    if (selectedFiles.length < 2)
      fileLabel.textContent = `${file.name} · ${formatBytes(file.size)}`;
    originalInfo.textContent = `${bitmap.width} × ${bitmap.height} · ${formatBytes(file.size)}`;
    adjustedPreview.classList.add("hidden");
    adjustedPlaceholder.classList.remove("hidden");
    adjustedInfo.textContent = "—";
    status.textContent = "Preparing your preview…";
    scheduleRender(0);
    return true;
  } catch (loadError) {
    URL.revokeObjectURL(nextSourceUrl);
    console.error("Could not open image:", loadError);
    showError("This image could not be opened. Try a JPG, PNG or WebP file.");
    return false;
  }
}

async function decodeImage(file, previewUrl = null) {
  if (typeof createImageBitmap === "function") return createImageBitmap(file);
  const temporaryUrl = previewUrl || URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image decoding failed."));
      image.src = temporaryUrl;
    });
  } finally {
    if (!previewUrl) URL.revokeObjectURL(temporaryUrl);
  }
}

function scheduleRender(delay = 220) {
  if (!sourceBitmap || isBatchProcessing) return;
  window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(renderImage, delay);
}

async function renderImage() {
  const token = ++renderToken;
  clearError();
  download.classList.add("hidden");
  status.textContent = "Updating preview…";
  let settings;
  try {
    settings = getSettings();
  } catch (settingsError) {
    status.textContent = settingsError.message;
    return;
  }

  try {
    const result = await encodeImage(sourceBitmap, settings);
    if (token !== renderToken) return;
    setAdjustedPreview(result.blob, result.width, result.height);
    if (downloadUrl && downloadUrl !== resultUrl)
      URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
    if (selectedFiles.length < 2) {
      downloadUrl = resultUrl;
      download.href = downloadUrl;
      download.download = outputFilename(sourceFile.name, settings.mime);
      download.textContent = "Download image";
      download.classList.remove("hidden");
    }

    const difference = Math.round(
      (1 - result.blob.size / sourceFile.size) * 100,
    );
    if (selectedFiles.length > 1) {
      status.textContent =
        "Preview ready for the first image. Compress the selected batch to download them together.";
    } else {
      status.textContent =
        difference > 0
          ? `Preview ready · ${difference}% smaller than the original.`
          : difference < 0
            ? `Preview ready · output is ${Math.abs(difference)}% larger than the original.`
            : "Preview ready · about the same file size as the original.";
    }
  } catch (renderError) {
    if (token === renderToken) {
      console.error("Image adjustment failed:", renderError);
      showError(renderError.message || "Could not adjust this image.");
      status.textContent = "Preview could not be created.";
    }
  }
}

async function processBatch() {
  if (selectedFiles.length < 2 || isBatchProcessing) return;
  let settings;
  try {
    settings = getSettings();
  } catch (settingsError) {
    showError(settingsError.message);
    return;
  }

  isBatchProcessing = true;
  window.clearTimeout(renderTimer);
  renderToken += 1;
  setBatchControlsDisabled(true);
  revokeOutputUrls();
  download.classList.add("hidden");
  clearError();

  const results = [];
  let totalOutputBytes = 0;
  try {
    for (let index = 0; index < selectedFiles.length; index += 1) {
      const file = selectedFiles[index];
      status.textContent = `Compressing image ${index + 1} of ${selectedFiles.length}…`;
      const bitmap = index === 0 ? sourceBitmap : await decodeImage(file);
      if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) {
        if (index > 0) bitmap.close?.();
        throw new Error(
          `${file.name} is too large for this browser tab. Remove it or resize a smaller copy first.`,
        );
      }
      try {
        const result = await encodeImage(bitmap, settings);
        if (totalOutputBytes + result.blob.size > MAX_BATCH_OUTPUT_BYTES) {
          throw new Error(
            "The batch output would exceed 250 MB. Split the images into smaller groups or reduce the maximum width.",
          );
        }
        const name = outputFilename(file.name, settings.mime);
        results.push({ name, blob: result.blob });
        totalOutputBytes += result.blob.size;
        if (index === 0)
          setAdjustedPreview(result.blob, result.width, result.height);
      } finally {
        if (index > 0) bitmap.close?.();
      }
    }

    status.textContent = "Packing your images into a ZIP…";
    const zipBlob = await createStoredZip(results);
    downloadUrl = URL.createObjectURL(zipBlob);
    download.href = downloadUrl;
    download.download = "quickshrink-images.zip";
    download.textContent = `Download ZIP · ${formatBytes(totalOutputBytes)}`;
    download.classList.remove("hidden");

    const inputBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);
    const change = Math.round((1 - totalOutputBytes / inputBytes) * 100);
    status.textContent =
      change > 0
        ? `Ready · ${results.length} images · ${change}% smaller overall.`
        : `Ready · ${results.length} images · ${formatBytes(totalOutputBytes)} total.`;
  } catch (batchError) {
    console.error("Image batch processing failed:", batchError);
    showError(batchError.message || "Could not process this image batch.");
    status.textContent = "Batch could not be completed.";
  } finally {
    isBatchProcessing = false;
    setBatchControlsDisabled(false);
  }
}

function setBatchControlsDisabled(disabled) {
  input.disabled = disabled;
  browseButton.disabled = disabled;
  qualityInput.disabled = disabled || formatSelect.value === "image/png";
  widthInput.disabled = disabled;
  formatSelect.disabled = disabled;
  batchButton.disabled = disabled || selectedFiles.length < 2;
  batchButton.textContent = disabled
    ? "Compressing images…"
    : `Compress ${selectedFiles.length} images into a ZIP`;
}

function getSettings() {
  const requestedWidth = Number.parseInt(widthInput.value, 10);
  if (
    !Number.isFinite(requestedWidth) ||
    requestedWidth < 0 ||
    requestedWidth > 12000
  ) {
    throw new Error("Enter a maximum width between 0 and 12,000 pixels.");
  }
  return {
    maxWidth: requestedWidth,
    mime: formatSelect.value,
    quality: Number(qualityInput.value) / 100,
  };
}

async function encodeImage(bitmap, settings) {
  const outputWidth =
    settings.maxWidth === 0
      ? bitmap.width
      : Math.min(bitmap.width, settings.maxWidth);
  const outputHeight = Math.max(
    1,
    Math.round(bitmap.height * (outputWidth / bitmap.width)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = outputWidth;
  canvas.height = outputHeight;
  const context = canvas.getContext("2d", {
    alpha: settings.mime !== "image/jpeg",
  });
  if (!context)
    throw new Error(
      "Your browser could not create an image preview. Try an updated browser.",
    );
  if (settings.mime === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, outputWidth, outputHeight);
  }
  context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);

  try {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error("The browser could not encode this image.")),
        settings.mime,
        settings.quality,
      );
    });
    if (blob.type !== settings.mime) {
      throw new Error(
        `This browser does not support ${settings.mime.replace("image/", "").toUpperCase()} output. Choose JPEG or PNG instead.`,
      );
    }
    return { blob, width: outputWidth, height: outputHeight };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function setAdjustedPreview(blob, width, height) {
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = URL.createObjectURL(blob);
  adjustedPreview.src = resultUrl;
  adjustedPreview.classList.remove("hidden");
  adjustedPlaceholder.classList.add("hidden");
  adjustedInfo.textContent = `${width} × ${height} · ${formatBytes(blob.size)}`;
}

function outputFilename(filename, mime) {
  const extension = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
  const baseName = filename.replace(/\.[^/.]+$/, "");
  return `${baseName}_quickshrink.${extension}`;
}

async function createStoredZip(entries) {
  if (entries.length > 0xffff)
    throw new Error("The ZIP archive contains too many files.");
  const localParts = [];
  const centralParts = [];
  const usedNames = new Set();
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime =
    (now.getHours() << 11) |
    (now.getMinutes() << 5) |
    Math.floor(now.getSeconds() / 2);
  const dosDate =
    (Math.max(0, now.getFullYear() - 1980) << 9) |
    ((now.getMonth() + 1) << 5) |
    now.getDate();
  let localOffset = 0;
  let centralSize = 0;

  for (const entry of entries) {
    const name = uniqueName(entry.name, usedNames);
    const nameBytes = encoder.encode(name);
    const size = entry.blob.size;
    if (
      nameBytes.length > 0xffff ||
      size > 0xffffffff ||
      localOffset > 0xffffffff
    ) {
      throw new Error(
        "This batch is too large to package as a standard ZIP file.",
      );
    }
    const content = new Uint8Array(await entry.blob.arrayBuffer());
    const crc = crc32(content);
    const local = new Uint8Array(30);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, dosTime, true);
    localView.setUint16(12, dosDate, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, size, true);
    localView.setUint32(22, size, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    localParts.push(local, nameBytes, entry.blob);

    const central = new Uint8Array(46);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, dosTime, true);
    centralView.setUint16(14, dosDate, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, size, true);
    centralView.setUint32(24, size, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    centralParts.push(central, nameBytes);

    localOffset += local.length + nameBytes.length + size;
    centralSize += central.length + nameBytes.length;
    if (localOffset > 0xffffffff || centralSize > 0xffffffff) {
      throw new Error(
        "This batch is too large to package as a standard ZIP file.",
      );
    }
  }

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, localOffset, true);
  endView.setUint16(20, 0, true);
  return new Blob([...localParts, ...centralParts, end], {
    type: "application/zip",
  });
}

function uniqueName(name, usedNames) {
  if (!usedNames.has(name)) {
    usedNames.add(name);
    return name;
  }
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  let index = 2;
  let candidate = `${stem} (${index})${extension}`;
  while (usedNames.has(candidate))
    candidate = `${stem} (${++index})${extension}`;
  usedNames.add(candidate);
  return candidate;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1)
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function revokeOutputUrls() {
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  if (downloadUrl && downloadUrl !== resultUrl)
    URL.revokeObjectURL(downloadUrl);
  resultUrl = null;
  downloadUrl = null;
}

function clearError() {
  error.textContent = "";
  error.classList.add("hidden");
}

function showError(message) {
  error.textContent = message;
  error.classList.remove("hidden");
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
