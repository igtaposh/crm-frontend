import { api } from "./base_url";

export type ImagePurpose =
  "hotels" | "destinations" | "transports" | "itineraries";
export class ImageUploadError extends Error {}

export function validImage(file: File) {
  return (
    ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
    file.size > 0 &&
    file.size <= 5 * 1024 * 1024
  );
}

export async function uploadImage(
  file: File,
  purpose: ImagePurpose,
  record_id?: string,
) {
  const { data } = await api.post("/images/signature", { purpose, record_id });
  const {
    cloud_name,
    api_key,
    signature,
    timestamp,
    public_id,
    upload_preset,
    overwrite,
  } = data.data;
  const form = new FormData();
  form.append("file", file);
  for (const [key, value] of Object.entries({
    api_key,
    signature,
    timestamp,
    public_id,
    upload_preset,
    overwrite,
  }))
    form.append(key, String(value));

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud_name)}/image/upload`,
      {
        method: "POST",
        body: form,
        credentials: "omit",
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!response.ok) throw new Error();
    const result = await response.json();
    if (
      result.public_id !== public_id ||
      typeof result.secure_url !== "string" ||
      !Number.isSafeInteger(result.version) ||
      typeof result.signature !== "string"
    )
      throw new Error();
    return {
      url: result.secure_url as string,
      proof: {
        public_id,
        version: result.version,
        signature: result.signature,
      },
      expires: (timestamp + 3500) * 1000,
    };
  } catch {
    throw new ImageUploadError("Image upload failed. Please try again.");
  }
}
