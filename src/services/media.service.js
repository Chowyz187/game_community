const cloudinary = require('../config/cloudinary');

function uploadImage(file) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder: 'game-community/forum',
        resource_type: 'image',
        allowed_formats: ['jpg', 'png', 'webp', 'gif']
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    ).end(file.buffer);
  });
}

async function deleteImages(images = []) {
  const results = await Promise.allSettled(
    images.filter((image) => image?.publicId)
      .map((image) => cloudinary.uploader.destroy(image.publicId))
  );
  results.filter((result) => result.status === 'rejected')
    .forEach((result) => console.error('[CLOUDINARY] Không xóa được ảnh:', result.reason));
}

async function uploadImages(files = []) {
  const results = await Promise.allSettled(files.map(uploadImage));
  const uploaded = results
    .filter((result) => result.status === 'fulfilled')
    .map((result) => result.value);
  const failed = results.find((result) => result.status === 'rejected');

  if (failed) {
    await deleteImages(uploaded);
    throw failed.reason;
  }
  return uploaded;
}

module.exports = { uploadImages, deleteImages };
