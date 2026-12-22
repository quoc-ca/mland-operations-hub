// FR-08-089 (Session 2026-12-19): a proof photo is shrunk in the browser before it is sent, longest side 1600 px,
// JPEG 0.85. A phone photo of several MB becomes a few hundred KB and stays under the server's 5 MB limit.
export const PROOF_MAX_SIDE = 1600;
const JPEG_QUALITY = 0.85;

const loadImage = src => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

const toBlob = (canvas, quality) => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));

/**
 * Resolves { blob, name }. The original file is kept when the browser cannot decode or draw it, or when it is already
 * small enough and the JPEG would not be smaller; the server still checks the type and size.
 */
export async function shrinkProofPhoto(file) {
  const name = (file.name || 'photo').replace(/\.[^.]*$/, '') + '.jpg';
  const source = URL.createObjectURL(file);
  try {
    const img = await loadImage(source);
    const scale = Math.min(1, PROOF_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await toBlob(canvas, JPEG_QUALITY);
    if (blob && (scale < 1 || blob.size < file.size)) return { blob, name };
  } catch {
    /* keep the original below */
  } finally {
    URL.revokeObjectURL(source);
  }
  return { blob: file, name: file.name || 'photo' };
}
