import { cityIcon, cityTitle, type CityId } from "./cities";

export async function makePostcard(source: HTMLCanvasElement, city: CityId) {
  const image = document.createElement("canvas");
  image.width = source.width;
  image.height = source.height;
  const ctx = image.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0);
  const size = Math.max(14, Math.round(image.width * 0.021));
  const text = cityTitle(city);
  ctx.font = `700 ${size}px system-ui`;
  const width = ctx.measureText(text).width + size * 4;
  const x = image.width - width - size * 0.75;
  const y = image.height - size * 3.05;
  ctx.fillStyle = "rgba(27, 43, 39, 0.94)";
  ctx.beginPath();
  ctx.roundRect(x, y, width, size * 2.3, size * 0.55);
  ctx.fill();
  const icon = new Image();
  icon.src = cityIcon(city);
  try {
    await icon.decode();
    ctx.drawImage(icon, x + size * 0.45, y + size * 0.35, size * 1.6, size * 1.6);
  } catch {
    // The visible city title is still present if the icon is unavailable offline.
  }
  ctx.fillStyle = "#fff7e7";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + size * 2.55, y + size * 1.17);
  return new Promise<Blob | null>((resolve) => image.toBlob(resolve, "image/png"));
}

export function downloadPostcard(blob: Blob, city: CityId) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = city + "-in-miniature-postcard.png";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
