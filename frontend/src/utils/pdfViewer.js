import { resolveBackendAssetUrl } from '../api/axiosInstance';

const isExtensionlessCloudinaryRaw = (url) =>
  /res\.cloudinary\.com\/.+\/raw\/upload\//i.test(url) && !/\.pdf(\?.*)?$/i.test(url);

/**
 * Resolves a PDF URL so it opens inline inside the browser tab instead of
 * triggering a "Save As" download (handles legacy extensionless Cloudinary raw URLs).
 * @param {string} rawUrl Stored PDF URL or /static path.
 * @returns {Promise<void>}
 */
export const openPdfInNewTab = async (rawUrl) => {
  const resolvedUrl = resolveBackendAssetUrl(rawUrl);
  if (!resolvedUrl) return;

  if (!isExtensionlessCloudinaryRaw(resolvedUrl)) {
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  // Open tab synchronously inside click handler to avoid popup blockers
  const newTab = window.open('', '_blank');
  if (newTab) {
    newTab.opener = null;
  }

  try {
    const response = await fetch(resolvedUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const buffer = await response.arrayBuffer();
    const pdfBlob = new Blob([buffer], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(pdfBlob);

    if (newTab) {
      newTab.location.href = blobUrl;
    } else {
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    }

    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    console.warn('[PdfViewer] Inline blob fallback failed, opening direct URL:', err?.message || err);
    if (newTab) {
      newTab.location.href = resolvedUrl;
    } else {
      window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
    }
  }
};

/**
 * Returns a browser-displayable inline PDF URL for iframe/embed previews.
 * For extensionless Cloudinary raw URLs, fetches and wraps bytes as application/pdf.
 */
export const resolveInlinePdfPreviewUrl = async (rawUrl, signal) => {
  const resolvedUrl = resolveBackendAssetUrl(rawUrl);
  if (!resolvedUrl) {
    return { url: '', isBlob: false };
  }

  if (!isExtensionlessCloudinaryRaw(resolvedUrl)) {
    return { url: resolvedUrl, isBlob: false };
  }

  const response = await fetch(resolvedUrl, { signal });
  if (!response.ok) {
    throw new Error(`PDF unavailable (HTTP ${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  const pdfBlob = new Blob([buffer], { type: 'application/pdf' });
  return { url: URL.createObjectURL(pdfBlob), isBlob: true };
};
