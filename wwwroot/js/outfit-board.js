const boardStorageKey = "closet.outfitBoard.v1";
const boardDefaults = {
  "帽子": [50, 12, 24],
  "トップス": [50, 32, 44],
  "アウター": [50, 32, 52],
  "ボトムス": [50, 63, 42],
  "ワンピース": [50, 48, 52],
  "セットアップ": [50, 48, 52],
  "靴": [50, 87, 30],
  "バッグ": [78, 60, 26],
  "小物・アクセサリー": [80, 22, 20]
};
let boardItems = null;
let boardSelected = null;
let boardCategory = "";
let boardDrag = null;
let pickerDragId = null;
let savingOutfit = false;

function boardClamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function initializeBoard() {
  if (boardItems !== null) return true;
  const saved = readStored(boardStorageKey, []);
  if (saved === null) return false;
  if (!Array.isArray(saved) || !saved.every(item =>
    item && typeof item.id === "string" && [item.x, item.y, item.size].every(Number.isFinite) &&
    item.x >= 0 && item.x <= 100 && item.y >= 0 && item.y <= 100 &&
    item.size >= 12 && item.size <= 100) ||
    new Set(saved.map(item => item.id)).size !== saved.length) {
    console.error("コーデボードの保存データが不正です");
    toast("コーデボードの保存データを読み込めませんでした");
    return false;
  }
  boardItems = saved;
  return true;
}

function storeBoard() {
  writeStored(boardStorageKey, boardItems);
}

function removeDeletedClothingFromBoard(id) {
  if (!initializeBoard()) return false;
  if (!boardItems.some(item => item.id === id)) return true;
  boardItems = boardItems.filter(item => item.id !== id);
  if (boardSelected === id) boardSelected = null;
  return writeStored(boardStorageKey, boardItems);
}

function updateBoardSelection() {
  document.querySelectorAll("#outfitBoard .board-item").forEach(element => {
    const selected = element.dataset.id === boardSelected;
    element.classList.toggle("selected", selected);
    element.setAttribute("aria-pressed", String(selected));
  });
  document.querySelectorAll("[data-board-action]").forEach(button => button.disabled = boardSelected === null);
  document.getElementById("clearBoardButton").disabled = boardItems.length === 0;
  document.getElementById("saveBoardImageButton").disabled = boardItems.length === 0;
  document.getElementById("saveOutfitButton").disabled = boardItems.length === 0 || savingOutfit;
  const selected = clothingItems.find(item => item.id === boardSelected);
  document.getElementById("boardStatus").textContent = selected ? `「${selected.name}」を選択中` : "服を選ぶと操作できます。";
}

function positionBoardItem(element, placement) {
  element.style.left = `${placement.x}%`;
  element.style.top = `${placement.y}%`;
  element.style.width = `${placement.size}%`;
}

function renderBoardItems() {
  const board = document.getElementById("outfitBoard");
  board.querySelectorAll(".board-item").forEach(element => element.remove());
  document.getElementById("boardEmpty").hidden = boardItems.length > 0;
  let missing = 0;
  boardItems.forEach(placement => {
    const item = clothingItems.find(clothing => clothing.id === placement.id);
    if (!item) {
      missing++;
      return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "board-item";
    button.dataset.id = item.id;
    button.setAttribute("aria-label", `${item.name}。矢印キーで移動`);
    const image = document.createElement("img");
    image.src = `/closet/images/${encodeURIComponent(item.id)}`;
    image.alt = "";
    image.draggable = false;
    button.append(image);
    positionBoardItem(button, placement);
    board.append(button);
  });
  if (boardSelected && !clothingItems.some(item => item.id === boardSelected)) boardSelected = null;
  updateBoardSelection();
  document.getElementById("removeMissingBoardItems").hidden = missing === 0;
  if (missing) document.getElementById("boardStatus").textContent = `${missing}件の服が見つかりません。画像保存はできません。`;
}

function renderBoardPicker() {
  const categories = [...new Set(clothingItems.map(item => clothingCategoryGroup(item.category)))];
  if (boardCategory && !categories.includes(boardCategory)) boardCategory = "";
  const filters = document.getElementById("boardCategories");
  filters.replaceChildren();
  ["", ...categories].forEach(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip" + (category === boardCategory ? " active" : "");
    button.textContent = category || "すべて";
    button.setAttribute("aria-pressed", String(category === boardCategory));
    button.addEventListener("click", () => {
      boardCategory = category;
      renderBoardPicker();
    });
    filters.append(button);
  });
  document.getElementById("boardPickerStatus").textContent = clothingItems.length ? "服をクリックまたはドラッグしてボードに置く" : "服がありません。登録画面から追加してください。";
  const picker = document.getElementById("boardPicker");
  picker.replaceChildren();
  clothingItems.filter(item => !boardCategory || clothingCategoryGroup(item.category) === boardCategory).forEach(item => {
    const placed = boardItems.some(placement => placement.id === item.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "picker-item" + (placed ? " placed" : "");
    button.setAttribute("aria-label", `${item.name}${placed ? "、配置中" : "をボードに置く"}`);
    const image = document.createElement("img");
    image.src = `/closet/images/${encodeURIComponent(item.id)}`;
    image.alt = "";
    image.draggable = false;
    const name = document.createElement("span");
    name.textContent = placed ? `${item.name}（配置中）` : item.name;
    button.append(image, name);
    button.draggable = true;
    button.addEventListener("dragstart", event => {
      pickerDragId = item.id;
      event.dataTransfer.setData("text/plain", item.id);
      event.dataTransfer.effectAllowed = "copy";
    });
    button.addEventListener("dragend", () => { pickerDragId = null; });
    button.addEventListener("click", () => placeBoardItem(item));
    picker.append(button);
  });
}

function placeBoardItem(item, point) {
  const placement = boardItems.find(entry => entry.id === item.id);
  if (placement) {
    if (point) Object.assign(placement, point);
  } else {
    const [x, y, size] = boardDefaults[item.category] || boardDefaults[clothingCategoryGroup(item.category)] || [50, 50, 40];
    boardItems.push({ id: item.id, x: point?.x ?? x, y: point?.y ?? y, size });
  }
  boardSelected = item.id;
  storeBoard();
  renderBoardItems();
  renderBoardPicker();
}

function renderOutfitBoard() {
  if (!initializeBoard()) {
    document.getElementById("boardPickerStatus").textContent = "保存データを読み込めません。ブラウザーの設定をご確認ください。";
    document.getElementById("clearBoardButton").disabled = true;
    document.getElementById("saveBoardImageButton").disabled = true;
    document.getElementById("saveOutfitButton").disabled = true;
    return;
  }
  if (!clothingLoaded) {
    document.getElementById("boardPickerStatus").textContent = "服を読み込めませんでした。一覧画面を確認してください。";
    return;
  }
  renderBoardItems();
  renderBoardPicker();
}

function startNewOutfit() {
  if (!initializeBoard() || !writeStored(boardStorageKey, [])) return;
  boardItems = [];
  boardSelected = null;
  boardCategory = "";
  pickerDragId = null;
  showScreen("styling");
}

function outfitForm() {
  const form = new FormData();
  form.append("__RequestVerificationToken", document.querySelector('#antiforgery input[name="__RequestVerificationToken"]').value);
  return form;
}

async function saveOutfit() {
  if (!boardItems?.length || savingOutfit) return;
  const name = prompt("コーデの名前を入力してください（40文字以内）");
  if (name === null) return;
  if (!name.trim() || name.trim().length > 40 || boardItems.length > 20) {
    toast("名前は40文字以内、服は1〜20件で入力してください");
    return;
  }
  const form = outfitForm();
  form.append("Name", name.trim());
  boardItems.forEach((item, index) => {
    for (const key of ["id", "x", "y", "size"]) form.append(`Items[${index}].${key}`, item[key]);
  });
  savingOutfit = true;
  updateBoardSelection();
  try {
    const response = await fetch("/closet/outfits", { method: "POST", body: form });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.message || `保存に失敗しました (${response.status})`);
    }
    toast("コーデを保存しました");
    if (currentScreenId() === "styling") showScreen("outfits");
  } catch (error) {
    console.error("コーデの保存に失敗しました", error);
    toast(error.message || "コーデを保存できませんでした");
  } finally {
    savingOutfit = false;
    updateBoardSelection();
  }
}

function changeBoardItem(action) {
  const index = boardItems.findIndex(item => item.id === boardSelected);
  if (index < 0) return;
  const item = boardItems[index];
  if (action === "smaller") item.size = boardClamp(item.size - 6, 12, 100);
  if (action === "bigger") item.size = boardClamp(item.size + 6, 12, 100);
  if (action === "front" || action === "back" || action === "remove") {
    boardItems.splice(index, 1);
    if (action === "front") boardItems.push(item);
    if (action === "back") boardItems.unshift(item);
    if (action === "remove") boardSelected = null;
  }
  storeBoard();
  renderBoardItems();
  if (action === "remove") renderBoardPicker();
}

async function createOutfitImage(snapshot) {
  const images = await Promise.all(snapshot.map(item => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("服の画像を読み込めませんでした。"));
    image.src = `/closet/images/${encodeURIComponent(item.id)}`;
  })));
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1200;
  const context = canvas.getContext("2d");
  context.fillStyle = "#e9e5dc";
  context.fillRect(0, 0, canvas.width, canvas.height);
  snapshot.forEach((item, index) => {
    const image = images[index];
    const size = canvas.width * item.size / 100;
    const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, canvas.width * item.x / 100 - width / 2, canvas.height * item.y / 100 - height / 2, width, height);
  });
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("コーデ画像を作成できませんでした。");
  return blob;
}

async function saveBoardImage() {
  if (!boardItems || !boardItems.length) return;
  const snapshot = boardItems.map(item => ({ ...item }));
  const button = document.getElementById("saveBoardImageButton");
  button.disabled = true;
  try {
    const blob = await createOutfitImage(snapshot);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "outfit.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("コーデ画像を保存しました");
  } catch (error) {
    console.error("コーデ画像の保存に失敗しました", error);
    toast(error.message || "コーデ画像を保存できませんでした");
  } finally {
    button.disabled = !boardItems.length;
  }
}

const outfitBoard = document.getElementById("outfitBoard");
outfitBoard.addEventListener("dragover", event => {
  if (!pickerDragId) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
});
outfitBoard.addEventListener("drop", event => {
  if (!pickerDragId || !boardItems) return;
  event.preventDefault();
  const item = clothingItems.find(clothing => clothing.id === pickerDragId);
  pickerDragId = null;
  if (!item) return;
  const bounds = outfitBoard.getBoundingClientRect();
  placeBoardItem(item, {
    x: boardClamp((event.clientX - bounds.left) / bounds.width * 100, 0, 100),
    y: boardClamp((event.clientY - bounds.top) / bounds.height * 100, 0, 100)
  });
});
outfitBoard.addEventListener("pointerdown", event => {
  const element = event.target.closest(".board-item");
  if (!element || event.button !== 0) return;
  const item = boardItems.find(placement => placement.id === element.dataset.id);
  boardSelected = item.id;
  updateBoardSelection();
  element.focus();
  boardDrag = { id: item.id, pointerId: event.pointerId, x: item.x, y: item.y, startX: event.clientX, startY: event.clientY };
  element.setPointerCapture(event.pointerId);
  event.preventDefault();
});
outfitBoard.addEventListener("pointermove", event => {
  if (!boardDrag || event.pointerId !== boardDrag.pointerId) return;
  const item = boardItems.find(placement => placement.id === boardDrag.id);
  const bounds = outfitBoard.getBoundingClientRect();
  item.x = boardClamp(boardDrag.x + (event.clientX - boardDrag.startX) / bounds.width * 100, 0, 100);
  item.y = boardClamp(boardDrag.y + (event.clientY - boardDrag.startY) / bounds.height * 100, 0, 100);
  positionBoardItem(event.target.closest(".board-item"), item);
});
function finishBoardDrag(event) {
  if (!boardDrag || event.pointerId !== boardDrag.pointerId) return;
  storeBoard();
  boardDrag = null;
}
outfitBoard.addEventListener("pointerup", finishBoardDrag);
outfitBoard.addEventListener("pointercancel", finishBoardDrag);
outfitBoard.addEventListener("keydown", event => {
  const element = event.target.closest(".board-item");
  if (!element) return;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!directions[event.key]) return;
  event.preventDefault();
  const item = boardItems.find(placement => placement.id === element.dataset.id);
  boardSelected = item.id;
  const step = event.shiftKey ? 5 : 1;
  item.x = boardClamp(item.x + directions[event.key][0] * step, 0, 100);
  item.y = boardClamp(item.y + directions[event.key][1] * step, 0, 100);
  positionBoardItem(element, item);
  updateBoardSelection();
  storeBoard();
});
outfitBoard.addEventListener("click", event => {
  const element = event.target.closest(".board-item");
  if (!element) return;
  boardSelected = element.dataset.id;
  updateBoardSelection();
});
document.querySelectorAll("[data-board-action]").forEach(button => {
  button.addEventListener("click", () => changeBoardItem(button.dataset.boardAction));
});
document.getElementById("clearBoardButton").addEventListener("click", () => {
  if (!boardItems || !boardItems.length || !confirm("ボードの服をすべて外しますか？")) return;
  boardItems = [];
  boardSelected = null;
  storeBoard();
  renderBoardItems();
  renderBoardPicker();
});
document.getElementById("saveBoardImageButton").addEventListener("click", saveBoardImage);
document.getElementById("saveOutfitButton").addEventListener("click", saveOutfit);
document.getElementById("removeMissingBoardItems").addEventListener("click", () => {
  if (!boardItems || !clothingLoaded) return;
  boardItems = boardItems.filter(item => clothingItems.some(clothing => clothing.id === item.id));
  storeBoard();
  renderBoardItems();
  renderBoardPicker();
});
