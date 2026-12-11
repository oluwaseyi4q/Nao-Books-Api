// Usage: npm run admin:create -- "Full Name" email@example.com "password"
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { User } from '../src/models/User.js';

const [name, email, password] = process.argv.slice(2);

const parsed = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8).max(72),
  })
  .safeParse({ name, email, password });

if (!parsed.success) {
  console.error('Usage: npm run admin:create -- "Full Name" email@example.com "password (8+ chars)"');
  process.exit(1);
}

await connectDb();

const data = parsed.data;
const existing = await User.findOne({ email: data.email });

if (existing) {
  existing.role = 'admin';
  await existing.save();
  console.log(`Existing user ${data.email} is now an admin.`);
} else {
  const passwordHash = await bcrypt.hash(data.password, 12);
  await User.create({ name: data.name, email: data.email, passwordHash, role: 'admin' });
  console.log(`Admin ${data.email} created.`);
}

await disconnectDb();
