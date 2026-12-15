/**
 * DANGEROUS: This permanently deletes the database named OLD_DATABASE_NAME.
 * This is intentionally separate from db:init and requires two explicit values.
 */
require('dotenv').config();
const mongoose = require('mongoose');

async function main() {
  const name = process.env.OLD_DATABASE_NAME;
  const confirmation = process.env.CONFIRM_DROP_OLD_DATABASE;

  if (!name || !confirmation || confirmation !== `DROP:${name}`) {
    throw new Error(
      'Từ chối xóa. Đặt OLD_DATABASE_NAME=<đúng tên DB> và ' +
      'CONFIRM_DROP_OLD_DATABASE=DROP:<đúng tên DB> trong .env rồi mới chạy.'
    );
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const currentName = mongoose.connection.name;

  if (currentName !== name) {
    throw new Error(
      `Tên DB trong URI là "${currentName}", không khớp OLD_DATABASE_NAME="${name}". ` +
      'Đã hủy để tránh xóa nhầm.'
    );
  }

  await mongoose.connection.dropDatabase();
  console.log(`[DB RESET] Database "${name}" đã bị xóa.`);
}

main()
  .catch((err) => { console.error('[DB RESET ERROR]', err.message); process.exitCode = 1; })
  .finally(async () => { await mongoose.disconnect(); });
