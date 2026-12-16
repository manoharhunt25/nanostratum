const mongoose = require("mongoose");
require("colors");

// Host dashboards make it easy to paste the connection string with a stray
// space, newline, quotes or the "MONGO_URI=" name in front; strip those.
const cleanUri = (v) => {
  const uri = (v || "")
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00A0]/g, "") // invisible characters from copy-paste
    .trim()
    .replace(/^MONGO_URI\s*=\s*/i, "") // a whole ".enviro" line pasted as the value
    .replace(/^["'\u201C\u201D]|["'\u201C\u201D]$/g, "")
    .trim();
  if (uri && !/^mongodb(\+srv)?:\/\//.test(uri)) {
    // Shows only the start and length, never the password, to help fix the setting
    console.error(`MONGO_URI looks wrong: starts with "${uri.slice(0, 6)}", ${uri.length} characters`);
  }
  return uri;
};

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
