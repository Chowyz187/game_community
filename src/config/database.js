const mongoose = require('mongoose');

async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`[DATABASE] Connected: ${mongoose.connection.name}`);
  return mongoose.connection;
}

module.exports = connectDB;
