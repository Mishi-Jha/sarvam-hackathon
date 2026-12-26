const MAX_SIDE = 2200;
const QUALITY = 0.85;

/**
 * A phone photo made small enough to send, and still sharp enough to read. Drawing it again also
 * drops the hidden data in the file, such as where it was taken.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", QUALITY));
    if (!photo) throw new Error();
    return photo;
  } catch {
    throw new Error("I can't open that file. Pick a photo or a screenshot.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
