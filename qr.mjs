import qrcode from './vendor/qrcode.mjs';

qrcode.stringToBytes = (text) => Array.from(new TextEncoder().encode(text));

export function createQr(text) {
  // Version 40 at M supports at most 2,331 bytes in byte mode. Bound work and
  // report overflow without truncating or silently changing the selected URL.
  if (new TextEncoder().encode(text).length > 2331) throw new Error('URL too long');
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  return qr;
}

export function drawQr(canvas, qr) {
  const count = qr.getModuleCount();
  const border = 4;
  const scale = Math.max(4, Math.ceil(1024 / (count + border * 2)));
  canvas.width = canvas.height = (count + border * 2) * scale;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (qr.isDark(row, column)) context.fillRect((column + border) * scale, (row + border) * scale, scale, scale);
    }
  }
}
