let outfitsRequestId = 0;

function openSavedOutfit(outfit) {
  if (!clothingLoaded) {
    toast("服を読み込めませんでした。クローゼットを確認してください");
    return;
  }
  if (!initializeBoard()) return;
  if (boardItems.length && !confirm("作業中の配置を、このコーデに置き換えますか？")) return;
  boardItems = outfit.items.filter(item => clothingItems.some(clothing => clothing.id === item.id))
    .map(item => ({ ...item }));
  const missing = outfit.items.length - boardItems.length;
  boardSelected = null;
  storeBoard();
  showScreen("styling");
  toast(missing ? `${missing}件の服が見つからないため除いて読み込みました` : "コーデを読み込みました");
}

async function loadSavedOutfits() {
  const requestId = ++outfitsRequestId;
  const status = document.getElementById("savedOutfitsStatus");
  const list = document.getElementById("savedOutfitsList");
  status.textContent = "読み込み中...";
  try {
    const response = await fetch("/closet/outfits", { cache: "no-store" });
    if (!response.ok) throw new Error(`一覧取得に失敗しました (${response.status})`);
    const outfits = await response.json();
    if (requestId !== outfitsRequestId) return;
    list.replaceChildren();
    status.textContent = outfits.length ? "" : "保存したコーデはありません。「コーデを組む」から作れます。";
    outfits.forEach(outfit => {
      const card = document.createElement("article");
      card.className = "outfit-card";
      const thumbnail = document.createElement("div");
      thumbnail.className = "outfit-thumb";
      thumbnail.setAttribute("aria-hidden", "true");
      outfit.items.filter(item => !clothingLoaded || clothingItems.some(clothing => clothing.id === item.id))
        .forEach(item => {
          const image = document.createElement("img");
          image.src = `/closet/images/${encodeURIComponent(item.id)}`;
          image.alt = "";
          image.style.left = `${item.x}%`;
          image.style.top = `${item.y}%`;
          image.style.width = `${item.size}%`;
          thumbnail.append(image);
        });
      const name = document.createElement("strong");
      name.textContent = outfit.name;
      const missing = clothingLoaded
        ? outfit.items.filter(item => !clothingItems.some(clothing => clothing.id === item.id)).length
        : 0;
      const warning = document.createElement("p");
      warning.className = "hint";
      warning.textContent = missing ? `${missing}件の服が見つかりません` : "";
      const actions = document.createElement("div");
      actions.className = "outfit-card-actions";
      const load = document.createElement("button");
      load.type = "button";
      load.textContent = "読み込む";
      load.setAttribute("aria-label", `${outfit.name}を読み込む`);
      load.addEventListener("click", () => openSavedOutfit(outfit));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "削除";
      remove.setAttribute("aria-label", `${outfit.name}を削除`);
      remove.addEventListener("click", () => deleteSavedOutfit(outfit, remove));
      actions.append(load, remove);
      card.append(thumbnail, name);
      if (missing) card.append(warning);
      card.append(actions);
      list.append(card);
    });
  } catch (error) {
    if (requestId !== outfitsRequestId) return;
    console.error("コーデの一覧を読み込めませんでした", error);
    list.replaceChildren();
    status.textContent = "コーデの一覧を読み込めませんでした。画面を開き直してください。";
    toast("コーデの一覧を読み込めませんでした");
  }
}

async function deleteSavedOutfit(outfit, button) {
  if (!confirm(`「${outfit.name}」を削除しますか？`)) return;
  button.disabled = true;
  try {
    const response = await fetch(`/closet/outfits/${encodeURIComponent(outfit.id)}`, { method: "DELETE", body: outfitForm() });
    if (!response.ok) throw new Error(`削除に失敗しました (${response.status})`);
    toast("コーデを削除しました");
    await loadSavedOutfits();
  } catch (error) {
    console.error("コーデの削除に失敗しました", error);
    toast(error.message || "コーデを削除できませんでした");
    button.disabled = false;
  }
}
