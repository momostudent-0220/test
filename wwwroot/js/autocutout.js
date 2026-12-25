export async function autoCutout(file) {
  const { removeBackground } = await import("https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm");
  return removeBackground(file);
}
