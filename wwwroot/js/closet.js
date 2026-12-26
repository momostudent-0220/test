const mainScreens = new Set(["closet", "outfits", "styling", "community", "profile"]);
const wideQuery = window.matchMedia("(min-width: 760px)");
const accountName = document.body.dataset.account.toLowerCase();
const preferenceKey = "closet.preferences.v1";
const savedLooksKey = "closet.savedLooks.v1";
const questions = [
  { id: "styles", title: "好きな服の系統は？", options: ["カジュアル", "ストリート", "きれいめ", "古着ミックス", "ナチュラル", "アメカジ", "ワーク", "ミリタリー", "スポーツ", "モード", "フェミニン", "ガーリー", "シンプル", "韓国風", "アウトドア", "その他"] },
  { id: "looks", title: "好きなコーデの組み合わせは？", options: ["🧥👖 カジュアル", "👕👟 ストリート", "👔👖 きれいめ", "👕👗 レイヤード", "🧥👟 アメカジ", "👔👗 フェミニン", "👕👖 シンプル", "🧥🥾 ワーク"] },
  { id: "inspiration", title: "コーデの参考にしたい雰囲気は？", options: ["レトロ", "都会的", "リラックス", "上品", "かわいい", "かっこいい", "個性的", "ベーシック", "その他"] },
  { id: "eras", title: "気になる年代・テイストは？", options: ["60年代", "70年代", "80年代", "90年代", "2000年代", "現代のミックス", "年代は気にしない", "その他"] },
  { id: "colors", title: "よく着る色は？", options: ["黒", "白", "グレー", "青", "茶色", "ベージュ", "緑", "ネイビー", "カーキ", "赤", "ピンク", "黄色", "オレンジ", "紫", "その他"] },
  { id: "newColors", title: "挑戦してみたい色は？", options: ["黒", "白", "青", "茶色", "緑", "赤", "黄色", "ピンク", "オレンジ", "紫", "ネイビー", "カーキ", "その他", "特になし"] },
  { id: "colorMood", title: "好きな色の雰囲気は？", options: ["モノトーン", "淡い色", "くすみカラー", "アースカラー", "はっきりした色", "明るい色", "暗めの色", "気分による", "その他"] },
  { id: "patterns", title: "好きな柄は？", options: ["無地", "チェック", "ストライプ", "ボーダー", "花柄", "ロゴ", "グラフィック", "ドット", "アニマル柄", "迷彩", "柄物は苦手", "その他"] },
  { id: "silhouette", title: "好きなシルエットは？", options: ["ゆったり", "ジャストサイズ", "細め", "アイテムによる", "オーバーサイズ", "短丈", "縦長", "メリハリのある形", "その他"] },
  { id: "topsFit", title: "トップスのサイズ感は？", options: ["大きめ", "ほどよくゆったり", "ジャスト", "タイト", "短丈", "服による", "その他"] },
  { id: "bottomsFit", title: "ボトムスの形は？", options: ["ワイド", "ストレート", "テーパード", "フレア", "スキニー", "ショート丈", "スカート", "服による", "その他"] },
  { id: "items", title: "よく着るアイテムは？", options: ["シャツ", "Tシャツ", "スウェット", "デニム", "スカート", "ワンピース", "ジャケット", "パーカー", "ニット", "カーディガン", "カーゴパンツ", "スラックス", "ベスト", "その他"] },
  { id: "outerwear", title: "好きな羽織り・アウターは？", options: ["デニムジャケット", "レザージャケット", "ブルゾン", "テーラードジャケット", "コート", "ミリタリージャケット", "シャツ", "カーディガン", "ベスト", "その他", "特になし"] },
  { id: "materials", title: "好きな素材や質感は？", options: ["デニム", "コットン", "ウール", "レザー", "スウェット", "コーデュロイ", "リネン", "ナイロン", "ニット", "気にしない", "その他"] },
  { id: "shoes", title: "よく合わせる靴は？", options: ["スニーカー", "革靴", "ローファー", "ブーツ", "サンダル", "パンプス", "気分による", "その他"] },
  { id: "accessories", title: "よく使う小物は？", options: ["帽子", "バッグ", "ベルト", "メガネ", "アクセサリー", "スカーフ", "時計", "靴下", "その他", "特になし"] },
  { id: "dislikes", title: "苦手な服や柄は？", options: ["派手な柄", "タイトな服", "露出の多い服", "フリル", "大きなロゴ", "鮮やかな色", "重たい服", "重ね着", "その他", "特になし"] },
  { id: "occasions", title: "コーデを考えたい場面は？", options: ["普段着", "仕事・学校", "デート", "旅行", "イベント", "友達とお出かけ", "カフェ", "ライブ・フェス", "ちょっとした外出", "その他"] },
  { id: "seasons", title: "どの季節のコーデに悩む？", options: ["春", "夏", "秋", "冬", "季節の変わり目", "雨の日", "特になし"] },
  { id: "priorities", title: "着こなしで大切にしたいことは？", options: ["動きやすさ", "個性", "合わせやすさ", "季節感", "清潔感", "着心地", "防寒・涼しさ", "トレンド", "体温調節", "お手入れのしやすさ", "その他"] },
  { id: "problems", title: "コーデで悩むことは？", options: ["服の組み合わせ", "色合わせ", "シルエット", "着回し", "重ね着", "小物合わせ", "いつも同じ服になる", "季節に合う服", "その他", "特になし"] },
  { id: "suggestions", title: "どんな提案が欲しい？", options: ["いつもの好み", "少し冒険", "おまかせ"], single: true },
  { id: "requests", title: "コーデで優先したいことは？", options: ["手持ちの服を着回す", "普段着ない服を使う", "シンプルにまとめる", "小物で変化をつける", "重ね着を楽しむ", "すぐ着られる組み合わせ", "その他"] }
];
const looks = {
  styling: { title: "古着ミックスの休日コーデ", author: "手持ちの服", pieces: ["🧥", "👕", "👖"] },
  mio: { title: "オーバーサイズでゆるく", author: "mio", pieces: ["🧥", "👖"] },
  haru: { title: "色で遊ぶレイヤード", author: "haru · 90s mix", pieces: ["👕", "👗"] },
  nana: { title: "古着シャツを主役に", author: "nana", pieces: ["👔", "👖"] },
  kei: { title: "ワーク系の休日コーデ", author: "kei", pieces: ["🧥", "👟"] }
};
let currentLookId = "mio";
let lookBackScreen = "community";

function readStored(key, fallback) {
  try {
    const scopedKey = `${key}.${accountName}`;
    let value = localStorage.getItem(scopedKey);
    if (value === null && accountName === "momo") {
      value = localStorage.getItem(key);
      if (value !== null) localStorage.setItem(scopedKey, value);
    }
    return value === null ? fallback : JSON.parse(value);
  } catch (error) {
    console.error("保存データを読み込めませんでした", error);
    toast("保存データを読み込めませんでした");
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(`${key}.${accountName}`, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("保存できませんでした", error);
    toast("保存できませんでした。ブラウザーの設定をご確認ください");
    return false;
  }
}

function openPreferences() {
  const saved = readStored(preferenceKey, {});
  if (saved === null) return;
  const container = document.getElementById("questions");
  container.replaceChildren();
  questions.forEach((question, index) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "question";
    const legend = document.createElement("legend");
    legend.textContent = `${index + 1}. ${question.title}`;
    fieldset.append(legend);
    const options = document.createElement("div");
    options.className = "question-options";
    const otherField = document.createElement("input");
    otherField.type = "text";
    otherField.className = "field question-other";
    otherField.name = question.id + "Other";
    otherField.placeholder = "その他の内容（任意）";
    otherField.setAttribute("aria-label", question.title + " その他の内容");
    otherField.value = typeof saved[question.id + "Other"] === "string" ? saved[question.id + "Other"] : "";
    otherField.hidden = !(Array.isArray(saved[question.id]) && saved[question.id].includes("その他"));
    question.options.forEach(value => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = question.single ? "radio" : "checkbox";
      input.name = question.id;
      input.value = value;
      input.checked = Array.isArray(saved[question.id]) && saved[question.id].includes(value);
      input.addEventListener("change", () => {
        if (input.checked && !question.single) {
          options.querySelectorAll("input").forEach(other => {
            if (other !== input && (input.value === "特になし" || other.value === "特になし")) other.checked = false;
          });
        }
        if (question.options.includes("その他")) {
          const otherOption = Array.from(options.querySelectorAll("input")).find(option => option.value === "その他");
          otherField.hidden = !otherOption.checked;
        }
      });
      const text = document.createElement("span");
      text.textContent = value;
      label.append(input, text);
      options.append(label);
    });
    fieldset.append(options);
    if (question.options.includes("その他")) fieldset.append(otherField);
    container.append(fieldset);
  });
  showScreen("preferences");
}

document.getElementById("preferencesForm").addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const answers = Object.fromEntries(questions.map(question => [question.id, data.getAll(question.id)]));
  questions.forEach(question => {
    if (answers[question.id].includes("その他")) {
      answers[question.id + "Other"] = String(data.get(question.id + "Other") || "").trim();
    }
  });
  if (writeStored(preferenceKey, answers)) {
    showScreen("profile");
    toast("好みの設定を保存しました");
  }
});

function getSavedLooks() {
  const saved = readStored(savedLooksKey, []);
  if (saved === null) return null;
  if (!Array.isArray(saved) || !saved.every(id => typeof id === "string" && Object.hasOwn(looks, id))) {
    console.error("保存したコーデのデータ形式が不正です");
    toast("保存したコーデを読み込めませんでした");
    return null;
  }
  return saved;
}

function updateSaveButtons(saved) {
  const stylingSaved = saved.includes("styling");
  const detailSaved = saved.includes(currentLookId);
  const stylingButton = document.getElementById("stylingSave");
  stylingButton.textContent = stylingSaved ? "♥ 保存済み" : "♡ 保存";
  stylingButton.setAttribute("aria-pressed", String(stylingSaved));
  const detailButton = document.getElementById("lookDetailSave");
  detailButton.textContent = detailSaved ? "♥" : "♡";
  detailButton.setAttribute("aria-pressed", String(detailSaved));
  detailButton.setAttribute("aria-label", detailSaved ? "保存を解除" : "コーデを保存");
}

function toggleSavedLook(id) {
  const saved = getSavedLooks();
  if (saved === null) return;
  const exists = saved.includes(id);
  const next = exists ? saved.filter(item => item !== id) : [...saved, id];
  if (!writeStored(savedLooksKey, next)) return;
  updateSaveButtons(next);
  toast(exists ? "コーデの保存を解除しました" : "コーデを保存しました");
}

function openLook(id, backScreen) {
  const saved = getSavedLooks();
  if (saved === null) return;
  updateSaveButtons(saved);
  if (id === "styling") {
    showScreen("stylingSample");
    document.getElementById("stylingBack").hidden = backScreen !== "savedLooks";
    return;
  }
  currentLookId = id;
  lookBackScreen = backScreen;
  const look = looks[id];
  document.getElementById("lookDetailTitle").textContent = look.title;
  document.getElementById("lookDetailAuthor").textContent = look.author;
  const stack = document.getElementById("lookDetailItems");
  const pieces = document.getElementById("lookDetailPieces");
  stack.replaceChildren();
  pieces.replaceChildren();
  look.pieces.forEach(piece => {
    const span = document.createElement("span");
    span.textContent = piece;
    stack.append(span);
    const item = document.createElement("div");
    item.className = "outfit-piece";
    item.textContent = piece;
    pieces.append(item);
  });
  updateSaveButtons(saved);
  showScreen("lookDetail");
}

function openSavedLooks() {
  const saved = getSavedLooks();
  if (saved === null) return;
  const grid = document.getElementById("savedLooksGrid");
  grid.replaceChildren();
  document.getElementById("savedEmpty").hidden = saved.length > 0;
  saved.forEach(id => {
    const look = looks[id];
    const card = document.createElement("button");
    card.className = "look-card";
    card.onclick = () => openLook(id, "savedLooks");
    const image = document.createElement("div");
    image.className = "look-image";
    const stack = document.createElement("div");
    stack.className = "look-stack";
    look.pieces.forEach(piece => {
      const span = document.createElement("span");
      span.textContent = piece;
      stack.append(span);
    });
    image.append(stack);
    const copy = document.createElement("div");
    copy.className = "look-copy";
    const title = document.createElement("strong");
    title.textContent = look.title;
    const author = document.createElement("small");
    author.textContent = look.author;
    copy.append(title, author);
    card.append(image, copy);
    grid.append(card);
  });
  showScreen("savedLooks");
}

function currentScreenId() {
  return document.querySelector(".screen.active").id;
}

function updateNav() {
  const id = currentScreenId();
  const sidebar = wideQuery.matches && document.body.classList.contains("view-web");
  document.getElementById("bottomNav").style.display = sidebar || mainScreens.has(id) || id === "add" ? "flex" : "none";
}

function showScreen(id) {
  if (!accountName && !["login", "register", "profile"].includes(id)) id = "login";
  if (id === "stylingSample") {
    const saved = getSavedLooks();
    if (saved !== null) updateSaveButtons(saved);
    document.getElementById("stylingBack").hidden = true;
  }
  document.querySelectorAll(".screen").forEach(screen => screen.classList.toggle("active", screen.id === id));
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.screen === (id === "styling" ? "outfits" : id)));
  if (id === "outfits") loadSavedOutfits();
  if (id === "styling") renderOutfitBoard();
  if (id === "community") loadCommunityPosts();
  if (id === "communityPost") loadPostOutfits();
  updateNav();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setView(mode) {
  document.body.classList.remove("view-web", "view-mobile");
  document.body.classList.add("view-" + mode);
  document.getElementById("viewToggle").textContent = mode === "web" ? "📱 スマホ表示に切り替え" : "🖥 Web表示に切り替え";
  updateNav();
}

function toggleView() {
  setView(document.body.classList.contains("view-web") ? "mobile" : "web");
}

wideQuery.addEventListener("change", updateNav);
setView("web");

function bindPhotoPreview(inputId, previewId, placeholderId) {
  const input = document.getElementById(inputId);
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const preview = document.getElementById(previewId);
      preview.src = reader.result;
      preview.style.display = "block";
      document.getElementById(placeholderId).style.display = "none";
    };
    reader.readAsDataURL(file);
  });
}

bindPhotoPreview("newItemInput", "newItemPreview", "newItemPlaceholder");

document.addEventListener("paste", event => {
  const screen = document.getElementById("judge");
  if (!screen.classList.contains("active")) return;
  const imageItem = Array.from(event.clipboardData?.items || [])
    .find(item => item.kind === "file" && ["image/jpeg", "image/png", "image/webp"].includes(item.type));
  const file = imageItem?.getAsFile();
  if (!file) return;

  const input = document.getElementById("newItemInput");
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
  event.preventDefault();
});

async function runJudge() {
  const input = document.getElementById("newItemInput");
  const photo = input.files && input.files[0];
  const status = document.getElementById("judgeStatus");
  if (!photo || photo.size === 0 || photo.size > 5 * 1024 * 1024) {
    status.textContent = "5MB以下の写真を選んでください。";
    return;
  }
  if (!document.getElementById("judgeConsent").checked) {
    status.textContent = "写真をOpenAIへ送信することへの同意が必要です。";
    return;
  }

  const form = new FormData();
  form.append("Photo", photo);
  form.append("Consent", "true");
  form.append("__RequestVerificationToken", document.querySelector('#antiforgery input[name="__RequestVerificationToken"]').value);
  const button = document.getElementById("runJudgeButton");
  button.disabled = true;
  status.textContent = "AIが確認しています。少しお待ちください。";
  try {
    const response = await fetch("/judge/run", { method: "POST", body: form });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || `判定に失敗しました (${response.status})`);
    renderJudgeResult(result);
    status.textContent = "";
    showScreen("judgeResult");
  } catch (error) {
    console.error("AI判定に失敗しました", error);
    status.textContent = error.message || "AI判定に失敗しました。";
  } finally {
    button.disabled = false;
  }
}

function renderJudgeResult(result) {
  const decision = document.getElementById("judgeDecision");
  decision.classList.toggle("skip", result.decision === "skip");
  decision.textContent = result.decision === "buy" ? "◎ 買う候補" : "△ 今回は見送り";
  document.getElementById("judgeScore").textContent = String(result.score);
  document.getElementById("judgeSummary").textContent = result.summary;
  const reasons = document.getElementById("judgeReasons");
  reasons.replaceChildren();
  result.reasons.forEach(reason => {
    const row = document.createElement("div");
    row.className = "reason";
    const icon = document.createElement("span");
    icon.className = "reason-icon";
    icon.textContent = "✦";
    const text = document.createElement("span");
    text.textContent = reason;
    row.append(icon, text);
    reasons.append(row);
  });
}

let clothingItems = [];
let clothingLoaded = false;
let currentClothing = null;
let editLoadVersion = 0;
let savingImage = false;
let savingInfo = false;
let deletingClothing = false;

const clothingCategoryGroups = new Map(Array.from(document.getElementById("clothingType").options,
  option => [option.value, option.dataset.group]));

function clothingCategoryGroup(category) {
  return clothingCategoryGroups.get(category) || category;
}

const categoryPickers = new Map();

function setupCategoryPicker(selectId) {
  const select = document.getElementById(selectId);
  const picker = document.querySelector(`[data-category-picker="${selectId}"]`);
  if (!select || !picker) return;

  const groupRow = picker.querySelector(".category-group-row");
  const search = picker.querySelector(".category-search");
  const optionRow = picker.querySelector(".category-option-row");
  const summary = picker.querySelector(".category-summary");
  const state = { group: "" };
  categoryPickers.set(selectId, state);

  const normalize = value => value.normalize("NFKC").toLowerCase();
  const render = () => {
    groupRow.querySelectorAll(".category-group").forEach(button => {
      const active = button.dataset.categoryGroup === state.group;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    search.placeholder = `「${state.group}」の中を検索`;
    const query = normalize(search.value.trim());
    const categories = Array.from(select.options).filter(option =>
      option.dataset.group === state.group && (!query || normalize(option.value).includes(query)));

    optionRow.replaceChildren();
    categories.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "category-option" + (option.value === select.value ? " selected" : "");
      button.textContent = option.value;
      button.setAttribute("aria-pressed", String(option.value === select.value));
      button.addEventListener("click", () => {
        select.value = option.value;
        render();
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      optionRow.append(button);
    });
    summary.textContent = select.value === state.group ? `選択中：${state.group}` : `選択中：${state.group} › ${select.value}`;
  };

  groupRow.querySelectorAll(".category-group").forEach(button => {
    button.addEventListener("click", () => {
      state.group = button.dataset.categoryGroup;
      search.value = "";
      select.value = Array.from(select.options).find(option => option.dataset.group === state.group).value;
      render();
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  search.addEventListener("input", render);

  state.render = render;
  syncCategoryPicker(selectId);
}

function syncCategoryPicker(selectId) {
  const select = document.getElementById(selectId);
  const state = categoryPickers.get(selectId);
  if (!select || !state) return;

  state.group = select.selectedOptions[0].dataset.group;
  document.querySelector(`[data-category-picker="${selectId}"] .category-search`).value = "";
  state.render();
}

setupCategoryPicker("clothingType");
setupCategoryPicker("infoType");

function filterClothing() {
  const filter = document.querySelector("#categoryFilters .chip.active").dataset.filter;
  const query = document.getElementById("searchClothes").value.trim().normalize("NFKC").toLowerCase();
  const hasFilters = filter !== "all" || !!query;
  document.getElementById("clearClothingFilters").disabled = !hasFilters;
  if (!clothingLoaded) return;

  let count = 0;
  document.querySelectorAll("#clothesGrid .clothes-card").forEach((card, index) => {
    const item = clothingItems[index];
    const matches = (filter === "all" || clothingCategoryGroup(item.category) === filter) &&
      [item.name, item.category, item.color].some(value => value.normalize("NFKC").toLowerCase().includes(query));
    card.hidden = !matches;
    if (matches) count++;
  });
  document.getElementById("clothingStatus").textContent = clothingItems.length === 0
    ? "まだ服がありません。「服を登録」から追加できます。"
    : count === 0 ? "条件に合うアイテムがありません。"
    : `${count}件のアイテムを表示中`;
}

function openClothing(item) {
  currentClothing = item;
  document.getElementById("deleteClothingStatus").textContent = "";
  document.getElementById("detailImage").src = `/closet/images/${item.id}`;
  document.getElementById("detailImage").alt = item.name;
  document.getElementById("detailName").textContent = item.name;
  document.getElementById("detailCategory").textContent = item.category;
  document.getElementById("detailColor").textContent = item.color;
  document.getElementById("detailSeasons").textContent = item.seasons.length ? item.seasons.join("・") : "季節未設定";
  document.getElementById("detailMemo").textContent = item.memo || "";
  document.getElementById("detailMemoBox").hidden = !item.memo;
  showScreen("itemDetail");
}

async function deleteClothing() {
  if (!currentClothing || deletingClothing) return;
  const item = currentClothing;
  if (!confirm(`「${item.name}」を削除しますか？\n写真も削除され、元に戻せません。\n保存済みコーデではこの服が表示されなくなります。投稿済みの画像は残ります。`)) return;
  const detail = document.getElementById("itemDetail");
  const status = document.getElementById("deleteClothingStatus");
  deletingClothing = true;
  detail.inert = true;
  status.textContent = "削除しています。";
  try {
    const response = await fetch(`/closet/items/${encodeURIComponent(item.id)}`, { method: "DELETE", body: outfitForm() });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message || `削除に失敗しました (${response.status})`);
    }
  } catch (error) {
    console.error("服を削除できませんでした", error);
    status.textContent = error.message || "服を削除できませんでした。";
    toast(status.textContent);
    return;
  } finally {
    deletingClothing = false;
    detail.inert = false;
  }
  if (currentClothing?.id === item.id) {
    currentClothing = null;
    if (currentScreenId() === "itemDetail") showScreen("closet");
  }
  const boardUpdated = removeDeletedClothingFromBoard(item.id);
  const loaded = await loadClothing();
  if (!boardUpdated) {
    alert("服は削除されましたが、作業中のボードを更新できませんでした。ボード画面をご確認ください。");
  }
  if (!loaded) {
    alert("服は削除されましたが、一覧を更新できませんでした。再読み込みしてください。");
  }
  if (boardUpdated && loaded) toast("服を削除しました");
  status.textContent = "";
}

function openInfoEditor() {
  if (!currentClothing || savingInfo) return;
  document.getElementById("infoName").value = currentClothing.name;
  document.getElementById("infoType").value = currentClothing.category;
  syncCategoryPicker("infoType");
  document.getElementById("infoColor").value = currentClothing.color;
  document.getElementById("infoMemo").value = currentClothing.memo || "";
  document.querySelectorAll("#editSeasonOptions .option").forEach(button => {
    const selected = currentClothing.seasons.includes(button.textContent);
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.getElementById("editInfoStatus").textContent = "";
  showScreen("itemInfoEdit");
}

async function saveClothingInfo() {
  if (savingInfo || !currentClothing) return;
  const item = currentClothing;
  const name = document.getElementById("infoName").value.trim();
  const status = document.getElementById("editInfoStatus");
  if (!name || name.length > 80) {
    status.textContent = "名前を80文字以内で入力してください。";
    return;
  }
  const category = document.getElementById("infoType").value;
  const color = document.getElementById("infoColor").value;
  const memo = document.getElementById("infoMemo").value;
  const seasons = Array.from(document.querySelectorAll("#editSeasonOptions .option.selected"), button => button.textContent);
  const form = new FormData();
  form.append("Name", name);
  form.append("Category", category);
  form.append("Color", color);
  form.append("Memo", memo);
  seasons.forEach(season => form.append("Seasons", season));
  form.append("__RequestVerificationToken", document.querySelector('#antiforgery input[name="__RequestVerificationToken"]').value);
  const editor = document.getElementById("itemInfoEdit");
  savingInfo = true;
  editor.inert = true;
  status.textContent = "保存しています。";
  try {
    const response = await fetch(`/closet/items/${item.id}/info`, { method: "PUT", body: form });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message || `保存に失敗しました (${response.status})`);
    }
    Object.assign(item, { name, category, color, seasons, memo });
    if (currentClothing?.id === item.id && (currentScreenId() === "itemInfoEdit" || currentScreenId() === "itemDetail")) {
      openClothing(item);
    }
    status.textContent = "";
    if (await loadClothing()) toast("服の特徴を保存しました");
    else alert("服の特徴は保存されましたが、一覧を更新できませんでした。再読み込みしてください。");
  } catch (error) {
    console.error("服の特徴の保存に失敗しました", error);
    status.textContent = error.message || "保存に失敗しました。";
  } finally {
    savingInfo = false;
    editor.inert = false;
  }
}

async function openImageEditor() {
  if (!currentClothing) return;
  if (savingImage) {
    toast("画像を保存しています。");
    return;
  }
  const item = currentClothing;
  const version = ++editLoadVersion;
  const status = document.getElementById("editImageStatus");
  const input = document.getElementById("edit-photoInput");
  const saveButton = document.getElementById("saveEditedImageButton");
  editPhotoEditor.reset();
  input.disabled = true;
  saveButton.disabled = true;
  status.textContent = "画像を読み込んでいます。";
  document.getElementById("editClothingName").textContent = item.name;
  showScreen("itemEdit");
  try {
    const response = await fetch(`/closet/images/${item.id}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`画像を読み込めませんでした (${response.status})`);
    const photo = await response.blob();
    if (version !== editLoadVersion) return;
    editPhotoEditor.loadPhoto(photo);
    status.textContent = "";
  } catch (error) {
    if (version !== editLoadVersion) return;
    console.error("画像を読み込めませんでした", error);
    status.textContent = "画像を読み込めませんでした。詳細画面に戻って再度お試しください。";
  } finally {
    if (version === editLoadVersion) input.disabled = false;
  }
}

async function saveEditedImage() {
  const item = currentClothing;
  const version = editLoadVersion;
  const status = document.getElementById("editImageStatus");
  let photo;
  try {
    photo = await editPhotoEditor.getPhoto();
  } catch (error) {
    status.textContent = error.message || "写真を準備できませんでした。";
    return;
  }
  if (!item || !photo || photo.size === 0 || photo.size > 5 * 1024 * 1024) {
    status.textContent = "5MB以下の写真を選んでください。";
    return;
  }
  const form = new FormData();
  form.append("Photo", photo, "photo");
  form.append("__RequestVerificationToken", document.querySelector('#antiforgery input[name="__RequestVerificationToken"]').value);
  const button = document.getElementById("saveEditedImageButton");
  const editor = document.getElementById("edit-photoEditor");
  savingImage = true;
  button.disabled = true;
  editor.inert = true;
  status.textContent = "画像を保存しています。";
  try {
    const response = await fetch(`/closet/items/${item.id}/image`, { method: "PUT", body: form });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message || `画像の保存に失敗しました (${response.status})`);
    }
  } catch (error) {
    console.error("画像の保存に失敗しました", error);
    status.textContent = error.message || "画像の保存に失敗しました。";
    return;
  } finally {
    savingImage = false;
    button.disabled = false;
    editor.inert = false;
  }
  status.textContent = "";
  const loaded = await loadClothing();
  if (version === editLoadVersion && currentClothing?.id === item.id && currentScreenId() === "itemEdit") {
    openClothing(clothingItems.find(clothing => clothing.id === item.id) || item);
  } else if (currentClothing?.id === item.id && currentScreenId() === "itemDetail") {
    document.getElementById("detailImage").src = `/closet/images/${item.id}`;
  }
  if (loaded) toast("画像を保存しました");
  else alert("画像は保存されましたが、一覧を更新できませんでした。再読み込みしてください。");
}

async function loadClothing() {
  try {
    const response = await fetch("/closet/items");
    if (response.status === 401) {
      document.getElementById("loginError").textContent = "ログインしてください。";
      document.getElementById("loginError").hidden = false;
      showScreen("login");
      return false;
    }
    if (!response.ok) throw new Error(`一覧取得に失敗しました (${response.status})`);
    clothingItems = await response.json();
    const grid = document.getElementById("clothesGrid");
    grid.replaceChildren();
    clothingItems.forEach(item => {
      const card = document.createElement("button");
      card.className = "clothes-card";
      card.onclick = () => openClothing(item);
      const photo = document.createElement("div");
      photo.className = "clothes-photo photo-olive";
      const image = document.createElement("img");
      image.src = `/closet/images/${item.id}`;
      image.alt = "";
      photo.append(image);
      const name = document.createElement("span");
      name.className = "cloth-name";
      name.textContent = item.name;
      const meta = document.createElement("span");
      meta.className = "cloth-meta";
      meta.textContent = `${item.category} ・ ${item.color}`;
      card.append(photo, name, meta);
      grid.append(card);
    });
    document.getElementById("itemCount").textContent = String(clothingItems.length);
    clothingLoaded = true;
    filterClothing();
    if (currentScreenId() === "styling") renderOutfitBoard();
    if (currentScreenId() === "outfits") loadSavedOutfits();
    if (currentScreenId() === "communityPost") renderPostPreview();
    return true;
  } catch (error) {
    clothingLoaded = false;
    if (currentScreenId() === "styling") renderOutfitBoard();
    if (currentScreenId() === "outfits") loadSavedOutfits();
    if (currentScreenId() === "communityPost") renderPostPreview();
    console.error("服の読み込みに失敗しました", error);
    document.getElementById("clothingStatus").textContent = "服を読み込めませんでした。アプリを再読み込みしてください。";
    return false;
  }
}

async function saveClothing() {
  const name = document.getElementById("clothingName").value.trim();
  let photo;
  try {
    photo = await addPhotoEditor.getPhoto();
  } catch (error) {
    alert(error.message || "写真を準備できませんでした。");
    return;
  }
  if (!name || name.length > 80 || !photo || photo.size > 5 * 1024 * 1024) {
    alert("名前（80文字以内）と5MB以下の写真を入力してください。");
    return;
  }
  const form = new FormData();
  form.append("Name", name);
  form.append("Category", document.getElementById("clothingType").value);
  form.append("Color", document.getElementById("clothingColor").value);
  form.append("Memo", document.getElementById("clothingMemo").value);
  document.querySelectorAll("#seasonOptions .option.selected").forEach(button => form.append("Seasons", button.textContent));
  form.append("Photo", photo, "photo");
  form.append("__RequestVerificationToken", document.querySelector('#antiforgery input[name="__RequestVerificationToken"]').value);
  const button = document.getElementById("saveClothingButton");
  button.disabled = true;
  try {
    const response = await fetch("/closet/items", { method: "POST", body: form });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message || `登録に失敗しました (${response.status})`);
    }
  } catch (error) {
    console.error("服の登録に失敗しました", error);
    alert(error.message || "服の登録に失敗しました。");
    return;
  } finally {
    button.disabled = false;
  }
  document.getElementById("clothingName").value = "";
  document.getElementById("clothingMemo").value = "";
  addPhotoEditor.reset();
  showScreen("closet");
  if (await loadClothing()) toast("服をクローゼットに追加しました");
  else alert("服は登録されましたが、一覧を更新できませんでした。再読み込みしてください。");
}

function toast(message) {
  const element = document.getElementById("toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => element.classList.remove("show"), 2200);
}

function setTab(button) {
  button.parentElement.querySelectorAll(".tab").forEach(tab => tab.classList.remove("active"));
  button.classList.add("active");
  toast("コーデ提案の画面イメージです");
}

function setChip(button) {
  button.parentElement.querySelectorAll(".chip").forEach(chip => chip.classList.remove("active"));
  button.classList.add("active");
}

document.querySelectorAll("#categoryFilters .chip").forEach(button => {
  button.setAttribute("aria-pressed", String(button.classList.contains("active")));
  button.addEventListener("click", () => {
    document.querySelectorAll("#categoryFilters .chip").forEach(chip => {
      chip.classList.toggle("active", chip === button);
      chip.setAttribute("aria-pressed", String(chip === button));
    });
    filterClothing();
  });
});

document.getElementById("searchClothes").addEventListener("input", filterClothing);
document.getElementById("clearClothingFilters").addEventListener("click", () => {
  document.getElementById("searchClothes").value = "";
  document.querySelector('#categoryFilters .chip[data-filter="all"]').click();
});

document.querySelectorAll("#seasonOptions .option, #editSeasonOptions .option").forEach(button => {
  button.addEventListener("click", () => {
    const selected = button.classList.toggle("selected");
    button.setAttribute("aria-pressed", String(selected));
  });
});

function exportCsv() {
  const rows = [["アイテム名", "種類", "色", "季節"], ...clothingItems.map(item => [item.name, item.category, item.color, item.seasons.join("・")])];
  const csv = rows.map(row => row.map(value => {
    const text = String(value);
    const safe = /^[\s]*[=+\-\x40]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = "closet.csv";
  link.click();
  URL.revokeObjectURL(link.href);
  toast("クローゼットのCSVを書き出しました");
}
const pageParams = new URLSearchParams(window.location.search);
if (pageParams.get("screen") === "login") {
  const loginError = document.getElementById("loginError");
  if (pageParams.get("error") === "service") loginError.textContent = "ログインサービスに接続できません。時間をおいて再度お試しください。";
  loginError.hidden = !["1", "service"].includes(pageParams.get("error"));
  document.getElementById("registeredNotice").hidden = pageParams.get("registered") !== "1";
  showScreen("login");
} else if (pageParams.get("screen") === "register") {
  const messages = {
    invalid: "メールアドレスまたはパスワードの形式を確認してください。",
    mismatch: "パスワードが一致しません。",
    confirm: "登録を完了できませんでした。入力内容をご確認ください。",
    service: "登録サービスに接続できません。時間をおいて再度お試しください。"
  };
  const registerError = document.getElementById("registerError");
  const message = messages[pageParams.get("error")];
  if (message) {
    registerError.textContent = message;
    registerError.hidden = false;
  }
  showScreen("register");
} else if (pageParams.get("screen") === "profile") {
  showScreen("profile");
}
if (pageParams.has("screen") || pageParams.has("error") || pageParams.has("registered")) {
  window.history.replaceState(null, "", window.location.pathname);
}
if (accountName) {
  loadClothing();
} else if (!["login", "register", "profile"].includes(currentScreenId())) {
  showScreen("login");
}
