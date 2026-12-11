// Fixes the address stored on books when the API's public address changes
// (a different port, or moving from localhost to a real domain).
// Usage: npm run files:rebase -- http://localhost:4000 http://localhost:5000
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Book } from '../src/models/Book.js';

const [from, to] = process.argv.slice(2).map((v) => v?.replace(/\/+$/, ''));
if (!from || !to || !/^https?:\/\//.test(from) || !/^https?:\/\//.test(to)) {
  console.error('Usage: npm run files:rebase -- http://old-address http://new-address');
  process.exit(1);
}

await connectDb();

let changed = 0;
for (const field of ['fileUrl', 'coverUrl']) {
  const books = await Book.find({ [field]: { $regex: `^${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/files/` } }).select(field);
  for (const book of books) {
    await Book.updateOne({ _id: book._id }, { $set: { [field]: book[field].replace(from, to) } });
    changed += 1;
  }
}

console.log(`Updated ${changed} address${changed === 1 ? '' : 'es'} from ${from} to ${to}.`);
await disconnectDb();
