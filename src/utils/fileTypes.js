// Detect file types from their first bytes. Never trust the filename or the browser's content-type.

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ZIP_LOCAL_HEADER = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export function detectImage(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: '.jpg', contentType: 'image/jpeg' };
  if (buf.subarray(0, 8).equals(PNG)) return { ext: '.png', contentType: 'image/png' };
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
    return { ext: '.webp', contentType: 'image/webp' };
  }
  return null;
}

// An EPUB is a zip whose first entry is an uncompressed file named "mimetype" containing "application/epub+zip".
export function isEpub(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 64) return false;
  if (!buf.subarray(0, 4).equals(ZIP_LOCAL_HEADER)) return false;
  if (buf.readUInt16LE(8) !== 0) return false; // must be stored, not compressed
  const nameLength = buf.readUInt16LE(26);
  const extraLength = buf.readUInt16LE(28);
  if (buf.subarray(30, 30 + nameLength).toString('latin1') !== 'mimetype') return false;
  const dataStart = 30 + nameLength + extraLength;
  return buf.subarray(dataStart, dataStart + 20).toString('latin1') === 'application/epub+zip';
}
