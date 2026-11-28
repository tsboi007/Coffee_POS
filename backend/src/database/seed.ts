/* Dữ liệu mẫu - chạy lại nhiều lần không bị trùng. */
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const users = [
  { username: 'admin', password: 'admin123', fullName: 'Chủ quán', role: Role.ADMIN, counter: null },
  { username: 'thungan1', password: 'thungan123', fullName: 'Lan', role: Role.CASHIER, counter: 'Quầy 1' },
  { username: 'thungan2', password: 'thungan123', fullName: 'Hoa', role: Role.CASHIER, counter: 'Quầy 2' },
  { username: 'phache', password: 'phache123', fullName: 'Minh', role: Role.BARISTA, counter: null },
];

const products = [
  { name: 'Cà phê sữa đá', category: 'Cà phê', price: 29_000 },
  { name: 'Bạc xỉu', category: 'Cà phê', price: 32_000 },
  { name: 'Americano', category: 'Cà phê', price: 35_000 },
  { name: 'Latte', category: 'Cà phê', price: 45_000 },
  { name: 'Cappuccino', category: 'Cà phê', price: 45_000 },
  { name: 'Cold brew', category: 'Cà phê', price: 49_000 },
  { name: 'Trà đào cam sả', category: 'Trà', price: 45_000 },
  { name: 'Trà sữa', category: 'Trà', price: 39_000 },
  { name: 'Matcha đá xay', category: 'Đá xay', price: 55_000 },
  { name: 'Croissant', category: 'Bánh', price: 30_000, hasSizeL: false },
];

async function main() {
  for (const u of users) {
    const { password, ...rest } = u;
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: { ...rest, passwordHash: await bcrypt.hash(password, 10) },
    });
  }
  if ((await prisma.product.count()) === 0) {
    await prisma.product.createMany({ data: products });
  }
  console.log('Seed xong: %d nhân viên, %d món', users.length, await prisma.product.count());
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
