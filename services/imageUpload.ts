const MAX_IMAGE_BYTES = 1_200_000;
const MAX_IMAGE_DIMENSION = 1600;

export async function imageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('This image format could not be opened by the browser.');
  }

  try {
    let scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare the image for upload.');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const quality = Math.max(0.48, 0.82 - attempt * 0.06);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality));
      canvas.width = 0;
      canvas.height = 0;
      if (blob && blob.size <= MAX_IMAGE_BYTES) {
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the prepared image.'));
          reader.onerror = () => reject(new Error('Could not read the prepared image.'));
          reader.readAsDataURL(blob);
        });
      }
      scale *= 0.8;
    }
  } finally {
    bitmap.close();
  }

  throw new Error('This image is too large to upload. Choose a smaller image.');
}
