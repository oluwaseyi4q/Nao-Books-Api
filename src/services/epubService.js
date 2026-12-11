// Reads the details of an EPUB file (title, author, language, description, subjects, cover) from the file itself.
// Nothing is extracted to disk: only a few small entries are read into memory, each with a size limit.
import path from 'node:path';
import AdmZip from 'adm-zip';
import { XMLParser } from 'fast-xml-parser';
import { detectImage } from '../utils/fileTypes.js';

const MAX_CONTAINER_BYTES = 64 * 1024;
const MAX_OPF_BYTES = 2 * 1024 * 1024;
const MAX_COVER_BYTES = 2 * 1024 * 1024;

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  removeNSPrefix: true, // dc:title -> title, opf:role -> role
});

const toArray = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);
const textOf = (node) => (node !== null && typeof node === 'object' ? String(node['#text'] ?? '') : String(node ?? ''));

function readEntry(zip, name, maxBytes) {
  const entry = zip.getEntry(name);
  if (!entry || entry.isDirectory) return null;
  if (entry.header.size > maxBytes) return null; // declared uncompressed size
  try {
    return entry.getData();
  } catch {
    return null;
  }
}

function stripHtml(s) {
  return s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Returns { meta, coverBuffer } or { error }.
export function readEpubMetadata(buffer) {
  let zip;
  try {
    zip = new AdmZip(buffer);
  } catch {
    return { error: 'unreadable-zip' };
  }

  const containerXml = readEntry(zip, 'META-INF/container.xml', MAX_CONTAINER_BYTES);
  if (!containerXml) return { error: 'no-container' };

  let opfPath;
  let pkg;
  try {
    const rootfile = toArray(xml.parse(containerXml.toString('utf8'))?.container?.rootfiles?.rootfile)[0];
    opfPath = rootfile?.['@_full-path'];
    if (!opfPath) return { error: 'no-opf-path' };

    const opfXml = readEntry(zip, opfPath, MAX_OPF_BYTES);
    if (!opfXml) return { error: 'no-opf' };
    pkg = xml.parse(opfXml.toString('utf8'))?.package;
  } catch {
    return { error: 'bad-xml' };
  }
  if (!pkg?.metadata) return { error: 'no-metadata' };

  const md = pkg.metadata;
  const first = (node) => textOf(toArray(node)[0]).trim();

  const meta = {
    title: first(md.title),
    creators: toArray(md.creator).map((c) => textOf(c).trim()).filter(Boolean),
    language: first(md.language).toLowerCase().split('-')[0],
    description: stripHtml(first(md.description)),
    subjects: toArray(md.subject).map((s) => textOf(s).trim()).filter(Boolean),
  };

  // Cover: EPUB2 uses <meta name="cover" content="manifest-id">, EPUB3 uses properties="cover-image".
  const items = toArray(pkg.manifest?.item);
  const coverId = toArray(md.meta).find((m) => m?.['@_name'] === 'cover')?.['@_content'];
  const coverItem =
    items.find((i) => coverId && i['@_id'] === coverId) ??
    items.find((i) => String(i['@_properties'] ?? '').split(/\s+/).includes('cover-image'));

  let coverBuffer = null;
  if (coverItem?.['@_href']) {
    let coverPath;
    try {
      coverPath = path.posix.normalize(path.posix.join(path.posix.dirname(opfPath), decodeURIComponent(coverItem['@_href'])));
    } catch {
      coverPath = null;
    }
    const data = coverPath && readEntry(zip, coverPath, MAX_COVER_BYTES);
    if (data && detectImage(data)) coverBuffer = data;
  }

  return { meta, coverBuffer };
}
