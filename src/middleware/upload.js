import multer from 'multer';

export const MAX_COVER_BYTES = 2 * 1024 * 1024;
export const MAX_EPUB_BYTES = 15 * 1024 * 1024;

// Files are held in memory, checked by their bytes, then handed to the storage service.
const memory = multer.memoryStorage();

export const uploadCover = multer({ storage: memory, limits: { fileSize: MAX_COVER_BYTES, files: 1 } }).single('cover');
export const uploadEpub = multer({ storage: memory, limits: { fileSize: MAX_EPUB_BYTES, files: 1 } }).single('file');
