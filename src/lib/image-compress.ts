export async function compressReceiptImage(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;

  let targetW = width;
  let targetH = height;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      targetW = maxDimension;
      targetH = Math.round((height / width) * maxDimension);
    } else {
      targetH = maxDimension;
      targetW = Math.round((width / height) * maxDimension);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not initialize canvas context");
  }
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Failed to compress image"));
        else resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}
