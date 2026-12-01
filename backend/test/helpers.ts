import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { PrismaService } from '../src/prisma/prisma.service';

export const PASSWORD = 'secret123';

export const FIXTURE_PRODUCTS = [
  { id: 1, name: 'Latte', category: 'Cà phê', price: 45_000, hasSizeL: true, active: true },
  { id: 2, name: 'Cà phê sữa đá', category: 'Cà phê', price: 29_000, hasSizeL: true, active: true },
  { id: 3, name: 'Bạc xỉu', category: 'Cà phê', price: 32_000, hasSizeL: true, active: true },
  { id: 4, name: 'Croissant', category: 'Bánh', price: 30_000, hasSizeL: false, active: true },
  { id: 5, name: 'Trà đào (ngừng bán)', category: 'Trà', price: 45_000, hasSizeL: true, active: false },
];

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  tokens: Record<'admin' | 'cashier' | 'barista', string>;
}

/** Dựng NestJS app thật nối PostgreSQL test, nạp dữ liệu cố định, đăng nhập sẵn 3 vai. */
export async function createTestContext(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  await resetDatabase(prisma);

  const http = () => request(app.getHttpServer());
  const login = async (username: string) =>
    (await http().post('/api/auth/login').send({ username, password: PASSWORD }).expect(200)).body
      .accessToken as string;

  return {
    app,
    prisma,
    http,
    tokens: {
      admin: await login('admin'),
      cashier: await login('thungan1'),
      barista: await login('phache'),
    },
  };
}

export async function resetDatabase(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE sepay_transactions, order_items, orders, products, users RESTART IDENTITY CASCADE',
  );
  const hash = await bcrypt.hash(PASSWORD, 4);
  await prisma.user.createMany({
    data: [
      { username: 'admin', passwordHash: hash, fullName: 'Chủ quán', role: Role.ADMIN },
      { username: 'thungan1', passwordHash: hash, fullName: 'Lan', role: Role.CASHIER, counter: 'Quầy 1' },
      { username: 'phache', passwordHash: hash, fullName: 'Minh', role: Role.BARISTA },
    ],
  });
  await prisma.product.createMany({ data: FIXTURE_PRODUCTS });
  // createMany với id tường minh không đẩy sequence lên → chỉnh lại
  await prisma.$executeRawUnsafe(`SELECT setval('products_id_seq', (SELECT MAX(id) FROM products))`);
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
