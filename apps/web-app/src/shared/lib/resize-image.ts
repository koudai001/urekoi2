// 長辺を maxSize px に縮めて JPEG にする（スマホの写真が数百 KB くらいになる）
export async function resizeImage(file: File, maxSize = 1080): Promise<File> {
  const source = await loadImageSource(file);
  const scale = Math.min(1, maxSize / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (source instanceof ImageBitmap) source.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
}

// 画像を読み込む。createImageBitmap がない古いブラウザでは <img> で読む
async function loadImageSource(file: File) {
  if ("createImageBitmap" in window) {
    // 写真の向き（EXIF）も反映して読み込む
    return createImageBitmap(file);
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = url;
  });
  URL.revokeObjectURL(url);
  return image;
}
