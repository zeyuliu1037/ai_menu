/** Client-side only: shrinks a phone photo to a ~1280px JPEG before upload. */
export async function compressImage(file: File): Promise<File> {
  const { default: imageCompression } = await import('browser-image-compression');
  return imageCompression(file, { maxWidthOrHeight: 1280, fileType: 'image/jpeg', initialQuality: 0.8, useWebWorker: false });
}
