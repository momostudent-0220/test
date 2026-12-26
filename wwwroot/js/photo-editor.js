function createPhotoEditor(root, saveButton) {
  const get = role => root.querySelector(`[data-photo-role="${role}"]`);
  const photoInput = get("photoInput");
  const photoPreview = get("photoPreview");
  const cutoutEditor = get("cutoutEditor");
  const cutoutCanvas = get("cutoutCanvas");
  const cutoutStatus = get("cutoutStatus");
  const applyCutout = get("applyCutout");
  const cutoutMode = get("cutoutMode");
  const autoCutoutButton = get("autoCutout");
  const autoCutoutStatus = get("autoCutoutStatus");
  const backgroundCanvas = document.createElement("canvas");
  let sourceImage = null;
  let sourceFile = null;
  let sourceUrl = null;
  let cutoutUrl = null;
  let cutoutBlob = null;
  let cutoutPoints = [];
  let cutoutActions = [];
  let activeCutoutPointer = null;
  let cutoutCursor = null;
  let cutoutVersion = 0;
  let backgroundUndo = null;
  let backgroundChanged = false;

  function setAutoCutoutBusy(busy) {
    autoCutoutButton.disabled = busy;
    get("openCutout").disabled = busy;
    get("restorePhoto").disabled = busy;
    saveButton.disabled = busy;
  }

  function resetPhoto() {
    cutoutVersion++;
    setAutoCutoutBusy(false);
    sourceImage = null;
    sourceFile = null;
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
    sourceUrl = null;
    cutoutUrl = null;
    cutoutBlob = null;
    cutoutPoints = [];
    cutoutActions = [];
    backgroundUndo = null;
    backgroundChanged = false;
    activeCutoutPointer = null;
    cutoutEditor.hidden = true;
    get("cutoutTools").hidden = true;
    get("autoCutoutHint").hidden = true;
    get("restorePhoto").hidden = true;
    saveButton.disabled = false;
    photoPreview.removeAttribute("src");
    photoPreview.style.display = "none";
    photoPreview.parentElement.classList.remove("cutout-preview");
    get("uploadPlaceholder").style.display = "block";
    cutoutStatus.textContent = "";
    autoCutoutStatus.textContent = "";
  }

  function loadPhoto(file) {
    resetPhoto();
    if (!file) return;
    sourceFile = file;
    saveButton.disabled = true;
    const image = new Image();
    sourceImage = image;
    sourceUrl = URL.createObjectURL(file);
    photoPreview.src = sourceUrl;
    photoPreview.style.display = "block";
    get("uploadPlaceholder").style.display = "none";
    image.onload = () => {
      if (sourceImage !== image) return;
      get("cutoutTools").hidden = false;
      get("autoCutoutHint").hidden = false;
      saveButton.disabled = false;
    };
    image.onerror = () => {
      if (sourceImage !== image) return;
      resetPhoto();
      saveButton.disabled = true;
      photoInput.value = "";
      alert("写真を読み込めませんでした。JPEG・PNG・WebP形式の写真を選んでください。");
    };
    image.src = sourceUrl;
  }

  photoInput.addEventListener("change", () => loadPhoto(photoInput.files[0]));
  document.addEventListener("paste", event => {
    if (!root.closest(".screen")?.classList.contains("active")) return;
    const imageItem = Array.from(event.clipboardData?.items || [])
      .find(item => item.kind === "file" && (item.type.startsWith("image/") || item.type === ""));
    const file = imageItem?.getAsFile();
    if (!file) return;

    const transfer = new DataTransfer();
    transfer.items.add(file);
    photoInput.files = transfer.files;
    loadPhoto(file);
    event.preventDefault();
  });

  function setCutoutResult(blob) {
    cutoutBlob = blob;
    const previousUrl = cutoutUrl;
    cutoutUrl = URL.createObjectURL(blob);
    photoPreview.src = cutoutUrl;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    photoPreview.parentElement.classList.add("cutout-preview");
    get("restorePhoto").hidden = false;
  }

  autoCutoutButton.addEventListener("click", async () => {
    const file = sourceFile;
    if (!file || !sourceImage) return;
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      autoCutoutStatus.textContent = "5MB以下の写真を選んでください。";
      return;
    }
    const version = ++cutoutVersion;
    setAutoCutoutBusy(true);
    autoCutoutStatus.textContent = "AIを準備して背景を消しています。初回はダウンロードに時間がかかります。";
    try {
      const { autoCutout } = await import("./autocutout.js");
      const blob = await autoCutout(file);
      if (version !== cutoutVersion) return;
      if (!blob || blob.type !== "image/png" || blob.size === 0) {
        throw new Error("透過PNGを作成できませんでした。");
      }
      if (blob.size > 5 * 1024 * 1024) {
        throw new Error("切り抜き画像が5MBを超えました。小さい写真でお試しください。");
      }
      setCutoutResult(blob);
      autoCutoutStatus.textContent = "背景を消しました。仕上がりを確認してください。";
    } catch (error) {
      if (version !== cutoutVersion) return;
      console.error("AI切り抜きに失敗しました", error);
      autoCutoutStatus.textContent = `AI切り抜きに失敗しました。接続やブラウザーの設定を確認してください。${error.message ? `（${error.message}）` : ""}`;
    } finally {
      if (version === cutoutVersion) setAutoCutoutBusy(false);
    }
  });

  function drawCutout() {
    cutoutVersion++;
    const context = cutoutCanvas.getContext("2d");
    context.clearRect(0, 0, cutoutCanvas.width, cutoutCanvas.height);
    const backgroundMode = cutoutMode.value === "background";
    context.drawImage(backgroundMode ? backgroundCanvas : sourceImage, 0, 0, cutoutCanvas.width, cutoutCanvas.height);
    if (!backgroundMode && cutoutPoints.length) {
      context.beginPath();
      context.moveTo(cutoutPoints[0].x, cutoutPoints[0].y);
      cutoutPoints.slice(1).forEach(point => context.lineTo(point.x, point.y));
      if (cutoutPoints.length > 2) {
        context.fillStyle = "rgba(73, 98, 77, 0.25)";
        context.fill();
      }
      context.strokeStyle = "#fff";
      context.lineWidth = Math.max(2, cutoutCanvas.width / 400);
      context.stroke();
      let pointIndex = 0;
      cutoutActions.forEach(count => {
        const point = cutoutPoints[pointIndex];
        pointIndex += count;
        context.beginPath();
        context.arc(point.x, point.y, Math.max(4, cutoutCanvas.width / 200), 0, Math.PI * 2);
        context.fillStyle = "#e58b60";
        context.fill();
        context.stroke();
      });
    }
    if (cutoutCursor) {
      context.beginPath();
      context.arc(cutoutCursor.x, cutoutCursor.y, Math.max(6, cutoutCanvas.width / 150), 0, Math.PI * 2);
      context.strokeStyle = "#fff";
      context.stroke();
    }
    cutoutStatus.textContent = backgroundMode
      ? (backgroundChanged ? "続けて背景を消すか、「切り抜く」を押してください。" : "消したい背景をタップしてください。")
      : (cutoutPoints.length ? "服を囲んだら「切り抜く」を押してください。" : "服の周りをなぞってください。");
    get("undoCutoutPoint").disabled = activeCutoutPointer !== null || (backgroundMode ? !backgroundUndo : cutoutPoints.length === 0);
    get("resetCutoutPoints").disabled = activeCutoutPointer !== null || (backgroundMode ? !backgroundChanged : cutoutPoints.length === 0);
    applyCutout.disabled = activeCutoutPointer !== null || (backgroundMode ? !backgroundChanged : cutoutPoints.length < 3);
  }

  function resetCutoutEditor() {
    cutoutPoints = [];
    cutoutActions = [];
    activeCutoutPointer = null;
    cutoutCursor = null;
    backgroundCanvas.width = cutoutCanvas.width;
    backgroundCanvas.height = cutoutCanvas.height;
    backgroundCanvas.getContext("2d").drawImage(sourceImage, 0, 0, backgroundCanvas.width, backgroundCanvas.height);
    backgroundUndo = null;
    backgroundChanged = false;
    const backgroundMode = cutoutMode.value === "background";
    get("backgroundHint").hidden = !backgroundMode;
    get("backgroundSettings").hidden = !backgroundMode;
    get("traceHint").hidden = backgroundMode;
    drawCutout();
  }

  get("openCutout").addEventListener("click", () => {
    if (!sourceImage || !sourceImage.naturalWidth || !sourceImage.naturalHeight) return;
    autoCutoutStatus.textContent = "";
    const scale = Math.min(1, 1600 / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight));
    cutoutCanvas.width = Math.max(1, Math.round(sourceImage.naturalWidth * scale));
    cutoutCanvas.height = Math.max(1, Math.round(sourceImage.naturalHeight * scale));
    cutoutEditor.hidden = false;
    get("cutoutTools").hidden = true;
    saveButton.disabled = true;
    resetCutoutEditor();
  });
  cutoutMode.addEventListener("change", resetCutoutEditor);

  function cutoutPointFromEvent(event) {
    const bounds = cutoutCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(cutoutCanvas.width, (event.clientX - bounds.left) * cutoutCanvas.width / bounds.width)),
      y: Math.max(0, Math.min(cutoutCanvas.height, (event.clientY - bounds.top) * cutoutCanvas.height / bounds.height))
    };
  }

  function removeBackground(point) {
    const width = backgroundCanvas.width;
    const height = backgroundCanvas.height;
    const context = backgroundCanvas.getContext("2d", { willReadFrequently: true });
    const image = context.getImageData(0, 0, width, height);
    const pixels = image.data;
    const x = Math.min(width - 1, Math.max(0, Math.floor(point.x)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(point.y)));
    const start = y * width + x;
    const offset = start * 4;
    if (pixels[offset + 3] === 0) {
      cutoutStatus.textContent = "そこは既に透明です。消したい背景をタップしてください。";
      return;
    }
    const red = pixels[offset], green = pixels[offset + 1], blue = pixels[offset + 2];
    const tolerance = Number(get("cutoutTolerance").value) * 255 / 100;
    const threshold = 3 * tolerance * tolerance;
    const visited = new Uint8Array(width * height);
    const queue = new Uint32Array(width * height);
    let head = 0, tail = 0;
    queue[tail++] = start;
    visited[start] = 1;
    backgroundUndo = { image: context.getImageData(0, 0, width, height), changed: backgroundChanged };
    while (head < tail) {
      const index = queue[head++];
      const i = index * 4;
      const dr = pixels[i] - red, dg = pixels[i + 1] - green, db = pixels[i + 2] - blue;
      if (pixels[i + 3] === 0 || dr * dr + dg * dg + db * db > threshold) continue;
      pixels[i + 3] = 0;
      const column = index % width;
      for (let direction = 0; direction < 4; direction++) {
        if ((direction === 0 && column === 0) || (direction === 1 && column === width - 1) ||
            (direction === 2 && index < width) || (direction === 3 && index >= width * (height - 1))) continue;
        const neighbor = direction === 0 ? index - 1 : direction === 1 ? index + 1 : direction === 2 ? index - width : index + width;
        if (!visited[neighbor]) {
          visited[neighbor] = 1;
          queue[tail++] = neighbor;
        }
      }
    }
    context.putImageData(image, 0, 0);
    backgroundChanged = true;
    drawCutout();
  }

  cutoutCanvas.addEventListener("pointerdown", event => {
    if (activeCutoutPointer !== null || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    if (cutoutMode.value === "background") {
      cutoutCursor = null;
      removeBackground(cutoutPointFromEvent(event));
      return;
    }
    activeCutoutPointer = event.pointerId;
    cutoutCanvas.setPointerCapture(event.pointerId);
    cutoutPoints.push(cutoutPointFromEvent(event));
    cutoutActions.push(1);
    cutoutCursor = null;
    drawCutout();
  });
  function extendCutout(event) {
    if (event.pointerId !== activeCutoutPointer) return;
    const point = cutoutPointFromEvent(event);
    const last = cutoutPoints[cutoutPoints.length - 1];
    const minDistance = 2 * cutoutCanvas.width / cutoutCanvas.getBoundingClientRect().width;
    if (Math.hypot(point.x - last.x, point.y - last.y) < minDistance) return;
    cutoutPoints.push(point);
    cutoutActions[cutoutActions.length - 1]++;
    drawCutout();
  }
  cutoutCanvas.addEventListener("pointermove", extendCutout);
  cutoutCanvas.addEventListener("pointerup", event => {
    if (event.pointerId !== activeCutoutPointer) return;
    extendCutout(event);
    activeCutoutPointer = null;
    drawCutout();
  });
  cutoutCanvas.addEventListener("pointercancel", event => {
    if (event.pointerId !== activeCutoutPointer) return;
    activeCutoutPointer = null;
    drawCutout();
  });
  cutoutCanvas.addEventListener("keydown", event => {
    if (activeCutoutPointer !== null) return;
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(event.key)) return;
    event.preventDefault();
    cutoutCursor ??= { x: cutoutCanvas.width / 2, y: cutoutCanvas.height / 2 };
    const step = Math.max(1, cutoutCanvas.width / cutoutCanvas.getBoundingClientRect().width) * (event.shiftKey ? 1 : 5);
    if (event.key === "ArrowLeft") cutoutCursor.x = Math.max(0, cutoutCursor.x - step);
    if (event.key === "ArrowRight") cutoutCursor.x = Math.min(cutoutCanvas.width, cutoutCursor.x + step);
    if (event.key === "ArrowUp") cutoutCursor.y = Math.max(0, cutoutCursor.y - step);
    if (event.key === "ArrowDown") cutoutCursor.y = Math.min(cutoutCanvas.height, cutoutCursor.y + step);
    if (event.key === "Enter" || event.key === " ") {
      if (cutoutMode.value === "background") {
        removeBackground(cutoutCursor);
        return;
      }
      cutoutPoints.push({ ...cutoutCursor });
      cutoutActions.push(1);
    }
    drawCutout();
  });
  get("undoCutoutPoint").addEventListener("click", () => {
    if (cutoutMode.value === "background") {
      if (!backgroundUndo) return;
      backgroundCanvas.getContext("2d").putImageData(backgroundUndo.image, 0, 0);
      backgroundChanged = backgroundUndo.changed;
      backgroundUndo = null;
      drawCutout();
      return;
    }
    cutoutPoints.splice(-cutoutActions.pop());
    drawCutout();
  });
  get("resetCutoutPoints").addEventListener("click", () => {
    resetCutoutEditor();
  });
  get("cancelCutout").addEventListener("click", () => {
    cutoutVersion++;
    activeCutoutPointer = null;
    cutoutEditor.hidden = true;
    get("cutoutTools").hidden = false;
    saveButton.disabled = false;
  });
  get("restorePhoto").addEventListener("click", () => {
    cutoutBlob = null;
    photoPreview.src = sourceUrl;
    if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
    cutoutUrl = null;
    photoPreview.parentElement.classList.remove("cutout-preview");
    get("restorePhoto").hidden = true;
    autoCutoutStatus.textContent = "";
  });
  applyCutout.addEventListener("click", () => {
    const image = sourceImage;
    const version = cutoutVersion;
    const output = document.createElement("canvas");
    output.width = cutoutCanvas.width;
    output.height = cutoutCanvas.height;
    const context = output.getContext("2d");
    if (cutoutMode.value === "background") {
      context.drawImage(backgroundCanvas, 0, 0);
    } else {
      const area = Math.abs(cutoutPoints.reduce((sum, point, index) => {
        const next = cutoutPoints[(index + 1) % cutoutPoints.length];
        return sum + point.x * next.y - next.x * point.y;
      }, 0)) / 2;
      if (area < 1) {
        cutoutStatus.textContent = "服を囲むように、離れた3点以上を指定してください。";
        return;
      }
      context.beginPath();
      context.moveTo(cutoutPoints[0].x, cutoutPoints[0].y);
      cutoutPoints.slice(1).forEach(point => context.lineTo(point.x, point.y));
      context.closePath();
      context.clip();
      context.drawImage(image, 0, 0, output.width, output.height);
    }
    applyCutout.disabled = true;
    cutoutStatus.textContent = "切り抜き画像を作成しています。";
    output.toBlob(blob => {
      if (sourceImage !== image || cutoutEditor.hidden || cutoutVersion !== version) return;
      if (!blob || blob.size > 5 * 1024 * 1024) {
        cutoutStatus.textContent = blob ? "切り抜き画像が5MBを超えました。小さい写真でお試しください。" : "切り抜き画像を作成できませんでした。";
        applyCutout.disabled = false;
        return;
      }
      setCutoutResult(blob);
      cutoutEditor.hidden = true;
      get("cutoutTools").hidden = false;
      saveButton.disabled = false;
    }, "image/png");
  });

  async function getOptimizedPhoto() {
    const source = cutoutBlob || sourceFile;
    if (!source) return null;

    let bitmap;
    let fallbackUrl = null;
    if (typeof createImageBitmap === "function") {
      bitmap = await createImageBitmap(source);
    } else {
      fallbackUrl = URL.createObjectURL(source);
      bitmap = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("HEICなど、ブラウザーで読み込めない形式です。別の写真を選んでください。"));
        image.src = fallbackUrl;
      });
    }

    try {
      const width = bitmap.naturalWidth || bitmap.width;
      const height = bitmap.naturalHeight || bitmap.height;
      const scale = Math.min(1, 1024 / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const encode = type => new Promise(resolve => canvas.toBlob(resolve, type, 0.86));
      let result = await encode("image/webp");

      // Safariなど、WebPの書き出しに対応しない場合はJPEGへフォールバック
      if (!result || result.type !== "image/webp") {
        context.globalCompositeOperation = "destination-over";
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        result = await encode("image/jpeg");
      }

      if (!result) throw new Error("写真をJPEGまたはWebPに変換できませんでした。");
      if (result.type !== "image/jpeg" && result.type !== "image/webp") {
        throw new Error("写真をJPEGまたはWebPに変換できませんでした。別の写真を選んでください。");
      }

      const extension = result.type === "image/jpeg" ? "jpg" : "webp";
      return new File([result], `photo.${extension}`, { type: result.type });
    } finally {
      if (typeof bitmap.close === "function") bitmap.close();
      if (fallbackUrl) URL.revokeObjectURL(fallbackUrl);
    }
  }

  return {
    loadPhoto,
    getPhoto: getOptimizedPhoto,
    reset: () => {
      resetPhoto();
      photoInput.value = "";
    }
  };
}

const addPhotoEditor = createPhotoEditor(
  document.getElementById("add-photoEditor"),
  document.getElementById("saveClothingButton"));
const editPhotoEditor = createPhotoEditor(
  document.getElementById("edit-photoEditor"),
  document.getElementById("saveEditedImageButton"));
