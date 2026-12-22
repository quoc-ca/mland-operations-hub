// Review photos travel as data URLs inside a JSON body, so they are shrunk first: longest side 1600px, JPEG 0.8.
// A phone photo of several MB becomes a few hundred KB, which keeps the request small enough for the hosting proxy.
export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.8;

const readAsDataUrl = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const loadImage = src => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => {
  canvas.toBlob((blob) => resolve(blob), type, quality);
});

/** Resolves { blob, size, name }; falls back to the original file when the browser cannot decode or draw it. */
export async function compressReviewImage(file) {
  const original = await readAsDataUrl(file);
  try {
    const img = await loadImage(original);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY);
    if (blob && blob.size < file.size) {
      return { blob, size: blob.size, name: file.name || 'review.jpg' };
    }
  } catch {
    /* keep the original below */
  }
  return { blob: file, size: file.size, name: file.name || 'review.jpg' };
}
