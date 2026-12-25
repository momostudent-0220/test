let communityPostsRequest = 0;
let postOutfitsRequest = 0;
let postOutfits = [];
let submittingPost = false;

async function loadCommunityPosts() {
  const request = ++communityPostsRequest;
  const status = document.getElementById("communityPostsStatus");
  const list = document.getElementById("communityPosts");
  status.textContent = "読み込み中...";
  try {
    const response = await fetch("/community/posts", { cache: "no-store" });
    if (!response.ok) throw new Error(`一覧取得に失敗しました (${response.status})`);
    const posts = await response.json();
    if (request !== communityPostsRequest) return;
    list.replaceChildren();
    status.textContent = posts.length ? "" : "このPCの投稿はまだありません。";
    posts.forEach(post => {
      const card = document.createElement("article");
      card.className = "community-post";
      const image = document.createElement("img");
      image.src = `/community/posts/${encodeURIComponent(post.id)}/image`;
      image.alt = `${post.title}のコーデ画像`;
      const body = document.createElement("div");
      body.className = "look-copy";
      const title = document.createElement("strong");
      title.textContent = post.title;
      const author = document.createElement("small");
      author.textContent = "あなた · このPCのみ";
      const caption = document.createElement("p");
      caption.textContent = post.caption;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "投稿を削除";
      remove.setAttribute("aria-label", `${post.title}の投稿を削除`);
      remove.addEventListener("click", () => deleteCommunityPost(post, remove));
      body.append(title, author, caption, remove);
      card.append(image, body);
      list.append(card);
    });
  } catch (error) {
    if (request !== communityPostsRequest) return;
    console.error("投稿を読み込めませんでした", error);
    list.replaceChildren();
    status.textContent = "投稿を読み込めませんでした。画面を開き直してください。";
    toast("投稿を読み込めませんでした");
  }
}

async function deleteCommunityPost(post, button) {
  if (!confirm(`「${post.title}」の投稿を削除しますか？`)) return;
  button.disabled = true;
  try {
    const response = await fetch(`/community/posts/${encodeURIComponent(post.id)}`, { method: "DELETE", body: outfitForm() });
    if (!response.ok) throw new Error(`削除に失敗しました (${response.status})`);
    toast("投稿を削除しました");
    await loadCommunityPosts();
  } catch (error) {
    console.error("投稿を削除できませんでした", error);
    toast(error.message || "投稿を削除できませんでした");
    button.disabled = false;
  }
}

function renderPostPreview() {
  const select = document.getElementById("postOutfit");
  const preview = document.getElementById("postPreview");
  const outfit = postOutfits.find(item => item.id === select.value);
  preview.replaceChildren();
  const status = document.getElementById("postOutfitsStatus");
  const missing = outfit && clothingLoaded
    ? outfit.items.filter(item => !clothingItems.some(clothing => clothing.id === item.id)).length
    : 0;
  document.getElementById("submitCommunityPost").disabled = !outfit || !clothingLoaded || missing > 0 || submittingPost;
  if (!outfit) {
    if (postOutfits.length) status.textContent = "";
    return;
  }
  status.textContent = !clothingLoaded
    ? "服を読み込めません。クローゼットを確認してください。"
    : missing ? `${missing}件の服が見つかりません。コーデを読み込み、保存し直してください。` : "";
  outfit.items.filter(item => !clothingLoaded || clothingItems.some(clothing => clothing.id === item.id)).forEach(item => {
    const image = document.createElement("img");
    image.src = `/closet/images/${encodeURIComponent(item.id)}`;
    image.alt = "";
    image.style.left = `${item.x}%`;
    image.style.top = `${item.y}%`;
    image.style.width = `${item.size}%`;
    preview.append(image);
  });
}

async function loadPostOutfits() {
  const request = ++postOutfitsRequest;
  const select = document.getElementById("postOutfit");
  const status = document.getElementById("postOutfitsStatus");
  const selected = select.value;
  select.disabled = true;
  document.getElementById("submitCommunityPost").disabled = true;
  status.textContent = "読み込み中...";
  try {
    const response = await fetch("/closet/outfits", { cache: "no-store" });
    if (!response.ok) throw new Error(`コーデの取得に失敗しました (${response.status})`);
    const outfits = await response.json();
    if (request !== postOutfitsRequest) return;
    postOutfits = outfits;
    select.replaceChildren(new Option("コーデを選んでください", ""));
    outfits.forEach(outfit => select.add(new Option(outfit.name, outfit.id)));
    select.value = outfits.some(outfit => outfit.id === selected) ? selected : "";
    select.disabled = !outfits.length;
    status.textContent = outfits.length ? "" : "保存したコーデがありません。先に「コーデ」から保存してください。";
    renderPostPreview();
  } catch (error) {
    if (request !== postOutfitsRequest) return;
    console.error("コーデを読み込めませんでした", error);
    postOutfits = [];
    select.replaceChildren(new Option("読み込みに失敗しました", ""));
    renderPostPreview();
    status.textContent = "コーデを読み込めませんでした。画面を開き直してください。";
    toast("コーデを読み込めませんでした");
  }
}

document.getElementById("postOutfit").addEventListener("change", renderPostPreview);
document.getElementById("communityPostForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (submittingPost) return;
  const outfit = postOutfits.find(item => item.id === document.getElementById("postOutfit").value);
  if (!outfit) {
    toast("投稿するコーデを選んでください");
    return;
  }
  if (!clothingLoaded || outfit.items.some(item => !clothingItems.some(clothing => clothing.id === item.id))) {
    toast("服を読み込めないか、見つからない服が含まれています");
    return;
  }
  const caption = document.getElementById("postCaption").value.trim();
  if (caption.length > 200) {
    toast("コメントは200文字以内にしてください");
    return;
  }
  submittingPost = true;
  renderPostPreview();
  try {
    const image = await createOutfitImage(outfit.items);
    const form = outfitForm();
    form.append("OutfitId", outfit.id);
    form.append("Caption", caption);
    form.append("Image", image, "outfit.png");
    const response = await fetch("/community/posts", { method: "POST", body: form });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.message || `投稿に失敗しました (${response.status})`);
    }
    document.getElementById("postCaption").value = "";
    document.getElementById("postOutfit").value = "";
    toast("このPCに投稿しました");
    if (currentScreenId() === "communityPost") showScreen("community");
  } catch (error) {
    console.error("投稿できませんでした", error);
    toast(error.message || "投稿できませんでした");
  } finally {
    submittingPost = false;
    renderPostPreview();
  }
});
