// Uploaded images and design files live in MongoDB (GridFS), not on the
// server's disk, so they survive restarts on hosts with a temporary disk
// such as Render's free plan.
//
// Two buckets:
//   images       public design images, served at /uploads/images/<name>
//   designFiles  files buyers download after purchase; never served directly
const mongoose = require("mongoose");

const IMAGES = "images";
const DESIGN_FILES = "designFiles";

// Content type for a downloadable design file, by extension
const fileType = (ext) => (ext === ".pdf" ? "application/pdf" : "application/octet-stream");

const bucket = (name) => {
  if (!mongoose.connection.db) throw new Error("Database is not connected");
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: name });
};

const findOne = async (bucketName, filename) =>
  (await bucket(bucketName).find({ filename }).sort({ uploadDate: -1 }).limit(1).toArray())[0] || null;

const exists = async (bucketName, filename) => Boolean(await findOne(bucketName, filename));

// Stores a buffer under a name, replacing any file already stored under it
const put = async (bucketName, filename, buffer, contentType) => {
  const b = bucket(bucketName);
  const old = await b.find({ filename }).toArray();
  await new Promise((resolve, reject) => {
    b.openUploadStream(filename, { metadata: { contentType } })
      .on("error", reject)
      .on("finish", resolve)
      .end(buffer);
  });
  await Promise.all(old.map((f) => b.delete(f._id).catch(() => {})));
};

// Deletes files by name; missing files are ignored
const remove = async (bucketName, filenames) => {
  const b = bucket(bucketName);
  for (const filename of filenames) {
    const files = await b.find({ filename }).toArray();
    await Promise.all(files.map((f) => b.delete(f._id).catch(() => {})));
  }
};

// Deletes everything in a bucket (used by the seed script's --reset)
const clear = async (bucketName) => {
  await bucket(bucketName).drop().catch(() => {}); // fails harmlessly when the bucket is empty
};

// Streams a stored file into the response. Returns false when it doesn't exist.
const send = async (bucketName, filename, res, headers = {}) => {
  const file = await findOne(bucketName, filename);
  if (!file) return false;
  res.set({
    "Content-Type": (file.metadata && file.metadata.contentType) || "application/octet-stream",
    "Content-Length": String(file.length),
    ETag: `"${file._id}"`,
    ...headers,
  });
  await new Promise((resolve, reject) => {
    bucket(bucketName)
      .openDownloadStream(file._id)
      .on("error", reject)
      .on("end", resolve)
      .pipe(res);
  });
  return true;
};

module.exports = { IMAGES, DESIGN_FILES, fileType, put, remove, clear, exists, send };
