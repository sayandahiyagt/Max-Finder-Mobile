export const reportPhotoMaxBytes = 4 * 1024 * 1024;
export const reportPhotoTypes = "image/jpeg,image/png,image/webp";

function matches(bytes: Uint8Array, signature: number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export async function parseReportPhoto(value: FormDataEntryValue | null) {
  if (value === null || (value instanceof File && !value.name && !value.size)) {
    return { kind: "none" } as const;
  }

  if (!(value instanceof File) || !value.size || value.size > reportPhotoMaxBytes) {
    return { kind: "error", message: "Choose a JPEG, PNG, or WebP photo up to 4 MB." } as const;
  }

  const bytes = new Uint8Array(await value.slice(0, 12).arrayBuffer());
  const extension =
    value.type === "image/jpeg" && matches(bytes, [0xff, 0xd8, 0xff]) ? "jpg" :
    value.type === "image/png" && matches(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? "png" :
    value.type === "image/webp" && matches(bytes, [0x52, 0x49, 0x46, 0x46]) && matches(bytes, [0x57, 0x45, 0x42, 0x50], 8) ? "webp" :
    null;
  return extension
    ? { kind: "image", file: value, extension } as const
    : { kind: "error", message: "The selected file is not a supported JPEG, PNG, or WebP photo." } as const;
}
