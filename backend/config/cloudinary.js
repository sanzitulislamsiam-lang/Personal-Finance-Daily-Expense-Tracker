const cloudinary = require('cloudinary').v2;

const isConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Upload an image buffer or file path to Cloudinary if configured
 * @param {string} filePath
 * @returns {Promise<string|null>} Secure URL or null if not configured
 */
const uploadToCloudinary = async (filePath) => {
  if (!isConfigured) return null;
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'finance_tracker/receipts',
      resource_type: 'image',
    });
    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload error:', error.message);
    return null;
  }
};

module.exports = {
  isConfigured,
  uploadToCloudinary,
};
