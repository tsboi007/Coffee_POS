-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PAID', 'UNDERPAID', 'OVERPAID');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "SepayMatchResult" AS ENUM ('MATCHED', 'NO_ORDER', 'OUTGOING');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "paid_amount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "paid_at" TIMESTAMP(3),
ADD COLUMN     "payment_method" "PaymentMethod",
ADD COLUMN     "payment_status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID';

-- CreateTable
CREATE TABLE "sepay_transactions" (
    "id" INTEGER NOT NULL,
    "gateway" TEXT NOT NULL,
    "transaction_date" TIMESTAMP(3) NOT NULL,
    "account_number" TEXT NOT NULL,
    "code" TEXT,
    "content" TEXT NOT NULL,
    "transfer_type" TEXT NOT NULL,
    "transfer_amount" INTEGER NOT NULL,
    "reference_code" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "match_result" "SepayMatchResult" NOT NULL,
    "order_id" INTEGER,
    "raw_payload" JSONB NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sepay_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sepay_transactions_received_at_idx" ON "sepay_transactions"("received_at");

-- CreateIndex
CREATE INDEX "sepay_transactions_order_id_idx" ON "sepay_transactions"("order_id");

-- AddForeignKey
ALTER TABLE "sepay_transactions" ADD CONSTRAINT "sepay_transactions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

