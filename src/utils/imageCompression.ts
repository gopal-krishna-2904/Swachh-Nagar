const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

export interface ProcessedMedia {
  dataUrl: string;
  safeFileName: string;
  originalSizeKb: number;
  compressedSizeKb: number;
  isVideo: boolean;
  privacySanitized: boolean;
}

export function generateSafeUuidFilename(mimeType: string): string {
  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'video/mp4': 'mp4',
  };
  const ext = extMap[mimeType] || 'bin';
  const uuid =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${uuid}.${ext}`;
}

export async function processCivicAttachment(
  file: File,
  applyEdgePrivacyFilter: boolean
): Promise<ProcessedMedia> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Unsupported file format. Only JPG, PNG, WEBP, and MP4 are allowed.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File exceeds the 10 MB municipal upload cap.');
  }

  const originalSizeKb = Math.round(file.size / 1024);
  const safeFileName = generateSafeUuidFilename(file.type);

  if (file.type === 'video/mp4') {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      safeFileName,
      originalSizeKb,
      compressedSizeKb: originalSizeKb,
      isVideo: true,
      privacySanitized: false,
    };
  }

  // Re-encode via Canvas: strips EXIF metadata (including device identifiers) and compresses size
  const dataUrl = await compressImageViaCanvas(file, applyEdgePrivacyFilter);
  const compressedBytes = Math.round((dataUrl.length * 3) / 4);
  return {
    dataUrl,
    safeFileName,
    originalSizeKb,
    compressedSizeKb: Math.max(1, Math.round(compressedBytes / 1024)),
    isVideo: false,
    privacySanitized: true,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

function compressImageViaCanvas(
  file: File,
  applyPrivacyPlateStrip: boolean
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Optional lower-edge soft privacy vignette to obscure nearby vehicle plates if toggled
        if (applyPrivacyPlateStrip) {
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
          ctx.fillRect(0, Math.round(height * 0.9), width, Math.round(height * 0.1));
          ctx.restore();
        }

        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        URL.revokeObjectURL(objectUrl);
        resolve(compressed);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image for compression.'));
    };
    img.src = objectUrl;
  });
}
