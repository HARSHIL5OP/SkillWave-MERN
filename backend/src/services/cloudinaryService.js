import cloudinary from '../config/cloudinary.js';

const buildSafeFilename = (filename, resourceType, mimeType) => {
  const base = String(filename || 'upload')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_');

  if ((resourceType === 'raw' || mimeType === 'application/pdf') && !/\.pdf$/i.test(base)) {
    return `${base}.pdf`;
  }
  return base;
};

export const uploadBufferToCloudinary = (
  fileBuffer,
  resourceType = 'auto',
  folder = 'skillwave',
  options = {}
) => {
  const safeFilename = buildSafeFilename(options.filename, resourceType, options.mimeType);
  const mimeType = options.mimeType || (resourceType === 'raw' ? 'application/pdf' : 'application/octet-stream');

  return new Promise((resolve, reject) => {
    // If Cloudinary API credentials exist, use the official SDK upload_stream
    if (process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      const uploadOptions = {
        resource_type: resourceType,
        folder,
        use_filename: true,
        unique_filename: true,
        filename_override: safeFilename,
      };
      if (resourceType === 'raw' && /\.pdf$/i.test(safeFilename)) {
        uploadOptions.format = 'pdf';
      }

      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) return reject(error);
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            bytes: result.bytes,
            format: result.format,
            duration: result.duration || null,
          });
        }
      );
      uploadStream.end(fileBuffer);
    } else {
      // Fallback using preset via multipart upload (include filename & MIME type so PDFs keep .pdf extension)
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'dakkqbr4g';
      const preset = process.env.CLOUDINARY_UPLOAD_PRESET || 'demo-upload';
      const blob = new Blob([fileBuffer], { type: mimeType });
      const formData = new FormData();
      formData.append('file', blob, safeFilename);
      formData.append('upload_preset', preset);
      if (resourceType === 'raw') {
        formData.append('resource_type', 'raw');
      }

      const endpointType = resourceType === 'video' ? 'video' : resourceType === 'raw' ? 'raw' : 'image';
      fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${endpointType}/upload`, {
        method: 'POST',
        body: formData,
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.error) return reject(new Error(data.error.message));
          resolve({
            url: data.secure_url,
            publicId: data.public_id,
            bytes: data.bytes,
            format: data.format,
            duration: data.duration || null,
          });
        })
        .catch(reject);
    }
  });
};
