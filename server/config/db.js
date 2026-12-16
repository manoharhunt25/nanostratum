const mongoose = require("mongoose");
require("colors");

// Host dashboards make it easy to paste the connection string with a stray
// space, newline, quotes or the "MONGO_URI=" name in front; strip those.
const cleanUri = (v) =>
  (v || "")
    .trim()
    .replace(/^MONGO_URI\s*=\s*/i, "") // a whole ".enviro" line pasted as the value
    .replace(/^["']|["']$/g, "")
    .trim();

const connectDB = async () => {
  const uri = cleanUri(process.env.MONGO_URI);
  if (!uri) {
    console.error("Error: MONGO_URI is not set".red.bold);
    process.exit(1);
  }
  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB Connected: ${conn.connection.host}`.cyan.underline);
  } catch (error) {
    console.error(`Error: ${error.message}`.red.bold);
    process.exit(1); // Exit with a non-zero status code to indicate an error
  }
};

module.exports = connectDB;
module.exports.cleanUri = cleanUri;
