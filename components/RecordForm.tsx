import { useEffect, useRef, useState } from "react";
import { Plus, Upload, X } from "lucide-react";
import { message } from "@/api/base_url";
import { dateInput, label, type Row, title } from "@/constraints/records";
import Button from "./Button";
import ErrorMessage from "./Error";
import Input from "./Input";
import OrderedList from "./OrderedList";

class ImageUploadError extends Error {}

async function uploadImageToCloudinary(file: File) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  if (!cloudName || !uploadPreset)
    throw new ImageUploadError("Cloudinary image upload is not configured.");

  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", uploadPreset);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: form },
  );
  const result: unknown = await response.json();
  const payload =
    result && typeof result === "object"
      ? (result as Record<string, unknown>)
      : {};
  const uploadError =
    payload.error && typeof payload.error === "object"
      ? (payload.error as Record<string, unknown>)
      : {};
  if (!response.ok)
    throw new ImageUploadError(
      typeof uploadError.message === "string"
        ? uploadError.message
        : "Cloudinary could not upload the selected image.",
    );
  if (typeof payload.secure_url !== "string")
    throw new ImageUploadError("Cloudinary did not return an image URL.");
  return payload.secure_url;
}

type GalleryImage = {
  id: number;
  url: string;
  file: File | null;
  preview: string;
  uploadedUrl: string;
};

function normalizeImageUrls(value: unknown) {
  const urls = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split("\n")
      : [];
  return urls
    .filter((url): url is string => typeof url === "string")
    .map((url) => url.trim())
    .filter(Boolean);
}

export type Field = {
  name: string;
  required?: boolean;
  type?: string;
  choices?: string[];
  readOnly?: boolean;
};
export default function RecordForm({
  fields,
  initial = {},
  options = {},
  save,
  cancel,
  children,
}: {
  fields: Field[];
  initial?: Row;
  options?: Record<string, Row[]>;
  save: (data: Row) => Promise<void>;
  cancel: () => void;
  children?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const coverImageInput = useRef<HTMLInputElement>(null);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState("");
  const [coverImageRemoved, setCoverImageRemoved] = useState(false);
  const [uploadedCoverImageUrl, setUploadedCoverImageUrl] = useState("");
  const galleryFileInputs = useRef(new Map<number, HTMLInputElement>());
  const galleryPreviewUrls = useRef(new Set<string>());
  const nextGalleryImageId = useRef(0);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>(() => {
    const urls = normalizeImageUrls(initial.images_link);
    const images = urls.map((url) => ({
      id: nextGalleryImageId.current++,
      url,
      file: null,
      preview: url,
      uploadedUrl: "",
    }));
    return images.length
      ? images
      : [
          {
            id: nextGalleryImageId.current++,
            url: "",
            file: null,
            preview: "",
            uploadedUrl: "",
          },
        ];
  });
  useEffect(() => {
    if (!coverImageFile) return;
    const previewUrl = URL.createObjectURL(coverImageFile);
    setCoverImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [coverImageFile]);
  useEffect(
    () => () => {
      galleryPreviewUrls.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });
      galleryPreviewUrls.current.clear();
    },
    [],
  );
  const [destinations, setDestinations] = useState<string[]>(
      initial.destination_ids || [],
    ),
    [hotels, setHotels] = useState<string[]>(initial.hotel_ids || []);
  const [permissions, setPermissions] = useState<string[]>([]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget),
      data: Row = {};
    for (const { name, type, required } of fields) {
      const value = String(form.get(name) ?? "");
      if (name === "cover_image_link")
        data[name] = coverImageRemoved ? "" : initial[name] || "";
      else if (name === "images_link")
        data[name] = galleryImages
          .map((image) => image.uploadedUrl || image.url)
          .filter(Boolean);
      else if (name === "destination_ids") data[name] = destinations;
      else if (name === "hotel_ids") data[name] = hotels;
      else if (name === "permissions") data[name] = permissions;
      else if (type === "boolean") data[name] = form.has(name);
      else if (type === "lines")
        data[name] = value
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean);
      else if (value !== "")
        data[name] =
          type === "number"
            ? Number(value)
            : type === "password"
              ? value
              : value.trim();
      else if (
        required &&
        fields.length === 1 &&
        ["assigned_to", "itinerary_id"].includes(name)
      )
        data[name] = null;
      if (
        required &&
        typeof data[name] === "string" &&
        !data[name] &&
        !(name === "cover_image_link" && coverImageFile)
      ) {
        setError(`Please enter ${label(name)}`);
        return;
      }
      if (
        required &&
        name !== "hotel_ids" &&
        Array.isArray(data[name]) &&
        !data[name].length
      ) {
        setError(`Select at least one item for ${label(name)}`);
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      if (coverImageFile) {
        const imageUrl =
          uploadedCoverImageUrl ||
          (await uploadImageToCloudinary(coverImageFile));
        setUploadedCoverImageUrl(imageUrl);
        data.cover_image_link = imageUrl;
      }
      if (fields.some((field) => field.name === "images_link")) {
        const imageUrls: string[] = [];
        for (const image of galleryImages) {
          if (image.file) {
            const imageUrl =
              image.uploadedUrl || (await uploadImageToCloudinary(image.file));
            imageUrls.push(imageUrl);
            if (imageUrl !== image.uploadedUrl)
              setGalleryImages((current) =>
                current.map((item) =>
                  item.id === image.id
                    ? { ...item, uploadedUrl: imageUrl }
                    : item,
                ),
              );
          } else if (image.url) imageUrls.push(image.url);
        }
        data.images_link = imageUrls;
      }
      await save(data);
    } catch (err) {
      setError(err instanceof ImageUploadError ? err.message : message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="grid w-full gap-4 sm:grid-cols-2" onSubmit={submit}>
      {children}
      {fields.map(({ name, type, choices, required, readOnly }) => {
        const value = initial[name] ?? "";
        const fieldLabel =
          name === "password_hash" && fields.some((f) => f.name === "password")
            ? "New password"
            : name === "password"
              ? "Current password"
              : label(name);
        const caption = fieldLabel + (required ? " *" : "");
        if (name === "permissions")
          return (
            <fieldset key={name} className="col-span-full">
              <legend>Employee permissions *</legend>
              {[...new Set(options.permissions?.map((p) => p.module))].map(
                (module) => (
                  <div
                    key={module}
                    className="border-line flex flex-wrap items-center gap-3 border-b py-3"
                  >
                    <strong className="font-semibold tracking-tight w-28 capitalize">
                      {module === "quaries" ? "Queries" : module}
                    </strong>
                    {options.permissions
                      .filter((p) => p.module === module)
                      .map((p) => (
                        <label
                          className="min-w-0 text-[13px] font-medium flex gap-1"
                          key={p.id}
                        >
                          <input
                            className="size-4 accent-primary"
                            type="checkbox"
                            onChange={(e) =>
                              setPermissions(
                                e.target.checked
                                  ? [...permissions, p.id]
                                  : permissions.filter((id) => id !== p.id),
                              )
                            }
                          />
                          {p.action}
                        </label>
                      ))}
                  </div>
                ),
              )}
              {!options.permissions?.length && (
                <p className="text-muted">
                  No permission IDs available for this organization.
                </p>
              )}
            </fieldset>
          );
        if (name === "destination_ids" || name === "hotel_ids") {
          const hotel = name === "hotel_ids";
          return (
            <fieldset key={name} className="col-span-full">
              <legend className="mb-2 font-semibold">
                {label(name)} · {hotel ? "Check-in" : "Visit"} order
              </legend>
              <OrderedList
                name={label(name)}
                ids={hotel ? hotels : destinations}
                options={
                  hotel
                    ? options.hotel_ids?.filter((h) =>
                        destinations.includes(h.destinations),
                      )
                    : options.destination_ids
                }
                change={(ids) => {
                  if (hotel) setHotels(ids);
                  else {
                    setDestinations(ids);
                    if (options.hotel_ids)
                      setHotels(
                        hotels.filter((id) =>
                          ids.includes(
                            options.hotel_ids.find((h) => h.id === id)
                              ?.destinations,
                          ),
                        ),
                      );
                  }
                }}
              />
            </fieldset>
          );
        }
        if (type === "boolean")
          return (
            <label
              className="min-w-0 text-[13px] font-medium gap-1.5 flex items-center"
              key={name}
            >
              <input
                className="size-4 accent-primary"
                type="checkbox"
                name={name}
                defaultChecked={!!value}
              />
              {caption}
            </label>
          );
        if (name === "images_link")
          return (
            <fieldset
              className="col-span-full w-full grid content-start gap-3"
              key={name}
            >
              <legend className="text-[13px] font-medium">{caption}</legend>
              <div className="grid w-full gap-3">
                {galleryImages.map((image, index) => {
                  const removeImage = () => {
                    if (galleryPreviewUrls.current.delete(image.preview))
                      URL.revokeObjectURL(image.preview);
                    const emptySlotId = nextGalleryImageId.current++;
                    setGalleryImages((current) => {
                      const remaining = current.filter(
                        (item) => item.id !== image.id,
                      );
                      return remaining.length
                        ? remaining
                        : [
                            {
                              id: emptySlotId,
                              url: "",
                              file: null,
                              preview: "",
                              uploadedUrl: "",
                            },
                          ];
                    });
                  };
                  return (
                    <div
                      className={`relative w-full overflow-hidden rounded-xl border border-line bg-panel ${
                        image.preview ? "h-56" : "min-h-44 border-dashed"
                      }`}
                      key={image.id}
                    >
                      <input
                        ref={(input) => {
                          if (input)
                            galleryFileInputs.current.set(image.id, input);
                          else galleryFileInputs.current.delete(image.id);
                        }}
                        className="sr-only"
                        type="file"
                        accept="image/*"
                        aria-label={`Choose gallery image ${index + 1}`}
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          if (!file) return;
                          if (!file.type.startsWith("image/")) {
                            setError("Please select an image file.");
                            e.currentTarget.value = "";
                            return;
                          }
                          if (galleryPreviewUrls.current.delete(image.preview))
                            URL.revokeObjectURL(image.preview);
                          const preview = URL.createObjectURL(file);
                          galleryPreviewUrls.current.add(preview);
                          setGalleryImages((current) =>
                            current.map((item) =>
                              item.id === image.id
                                ? { ...item, file, preview, uploadedUrl: "" }
                                : item,
                            ),
                          );
                          setError("");
                          e.currentTarget.value = "";
                        }}
                      />
                      {image.preview ? (
                        <>
                          <img
                            className="absolute inset-0 size-full object-cover"
                            src={image.preview}
                            alt={`Selected gallery item ${index + 1}`}
                          />
                          <div
                            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"
                            aria-hidden="true"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 p-3">
                            <button
                              type="button"
                              className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black/55 px-3 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:opacity-60"
                              disabled={busy}
                              onClick={() =>
                                galleryFileInputs.current.get(image.id)?.click()
                              }
                            >
                              <Upload size={15} aria-hidden="true" />
                              Change image
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black/55 px-3 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:opacity-60"
                              aria-label={`Remove gallery image ${index + 1}`}
                              disabled={busy}
                              onClick={removeImage}
                            >
                              <X size={15} aria-hidden="true" />
                              Remove image
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="flex min-h-44 w-full flex-col items-center justify-center gap-2 bg-canvas text-sm font-medium text-muted transition-colors hover:text-primary focus:outline-2 focus:outline-inset focus:outline-primary disabled:opacity-60"
                            disabled={busy}
                            onClick={() =>
                              galleryFileInputs.current.get(image.id)?.click()
                            }
                          >
                            <Upload size={20} aria-hidden="true" />
                            Upload gallery image
                          </button>
                          {galleryImages.length > 1 && (
                            <button
                              type="button"
                              className="absolute right-2 top-2 inline-flex size-8 items-center justify-center rounded-full border border-line bg-panel/90 text-muted transition-colors hover:text-danger focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                              aria-label={`Remove gallery image slot ${index + 1}`}
                              title="Remove slot"
                              disabled={busy}
                              onClick={removeImage}
                            >
                              <X size={16} aria-hidden="true" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              {galleryImages.some((image) => image.file || image.url) && (
                <Button
                  type="button"
                  className="inline-flex w-full items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-medium text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                  disabled={busy}
                  onClick={() =>
                    setGalleryImages((current) => [
                      ...current,
                      {
                        id: nextGalleryImageId.current++,
                        url: "",
                        file: null,
                        preview: "",
                        uploadedUrl: "",
                      },
                    ])
                  }
                  loading={busy}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add More Images ({galleryImages.length})
                </Button>
              )}
            </fieldset>
          );
        if (type === "lines" || type === "textarea")
          return (
            <label
              className="min-w-0 text-[13px] font-medium grid content-start gap-1.5 col-span-full"
              key={name}
            >
              {caption}
              {type === "lines" ? " · One per line" : ""}
              <textarea
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name={name}
                rows={4}
                required={required}
                defaultValue={Array.isArray(value) ? value.join("\n") : value}
              />
            </label>
          );
        if (name === "cover_image_link") {
          const preview =
            coverImagePreview || (!coverImageRemoved ? value : "");
          return (
            <div className="w-147.5 grid content-start gap-1.5" key={name}>
              <span className="text-[13px] font-medium">{caption}</span>
              <input
                ref={coverImageInput}
                className="sr-only"
                type="file"
                accept="image/*"
                aria-label={caption}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (!file) return;
                  if (!file.type.startsWith("image/")) {
                    setError("Please select an image file.");
                    e.currentTarget.value = "";
                    return;
                  }
                  setCoverImageFile(file);
                  setCoverImageRemoved(false);
                  setUploadedCoverImageUrl("");
                  setError("");
                  e.currentTarget.value = "";
                }}
              />
              <div
                className={`relative w-full overflow-hidden rounded-xl border border-line bg-panel ${
                  preview ? "h-56" : "border-dashed p-3 sm:p-4"
                }`}
              >
                {preview ? (
                  <>
                    <img
                      className="absolute inset-0 size-full object-cover"
                      src={preview}
                      alt={`${fieldLabel} preview`}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 p-3">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black/55 px-3 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:opacity-60"
                        disabled={busy}
                        onClick={() => coverImageInput.current?.click()}
                      >
                        <Upload size={15} aria-hidden="true" />
                        Change image
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black/55 px-3 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:opacity-60"
                        aria-label={`Remove ${fieldLabel.toLowerCase()}`}
                        disabled={busy}
                        onClick={() => {
                          setCoverImageFile(null);
                          setCoverImagePreview("");
                          setCoverImageRemoved(true);
                          setUploadedCoverImageUrl("");
                        }}
                      >
                        <X size={15} aria-hidden="true" />
                        Remove image
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-primary">
                      <Upload size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">
                        Upload a cover image
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Select an image from your device.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                      disabled={busy}
                      onClick={() => coverImageInput.current?.click()}
                    >
                      Choose image
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        }
        const clear =
          required &&
          fields.length === 1 &&
          ["itinerary_id", "assigned_to"].includes(name);
        if (choices || options[name])
          return (
            <label
              className="min-w-0 text-[13px] font-medium grid content-start gap-1.5"
              key={name}
            >
              {caption}
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name={name}
                defaultValue={value}
                required={required && !clear}
              >
                <option value="">{clear ? "Unassigned" : "Select…"}</option>
                {choices?.map((c) => (
                  <option key={c}>{c}</option>
                ))}
                {value &&
                  options[name] &&
                  !options[name].some((o) => o.id === value) && (
                    <option value={value}>{value}</option>
                  )}
                {options[name]?.map((o) => (
                  <option key={o.id} value={o.id}>
                    {title(o)}
                    {o.client_name ? ` · ${o.client_name}` : ""}
                  </option>
                ))}
              </select>
            </label>
          );
        return (
          <Input
            key={name}
            name={name}
            label={fieldLabel + (type === "uuid" ? " ID" : "")}
            type={type === "uuid" ? "text" : type}
            required={required && !clear}
            readOnly={readOnly}
            min={
              type === "number" && !["longitude", "latitude"].includes(name)
                ? 0
                : undefined
            }
            pattern={
              name === "phone"
                ? "[6-9][0-9]{9}"
                : name === "currency"
                  ? "[a-zA-Z]{3}"
                  : type === "uuid"
                    ? "[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
                    : undefined
            }
            step={
              ["latitude", "longitude", "amount", "distance_km"].includes(name)
                ? "any"
                : undefined
            }
            defaultValue={type === "date" ? dateInput(value) : value}
            placeholder={clear ? "Leave blank to unassign" : undefined}
          />
        );
      })}
      <div className="col-span-full grid min-w-0 grid-cols-1 gap-5">
        <ErrorMessage text={error} />
        <div className="flex flex-wrap items-center gap-3 justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </Button>
          <Button loading={busy}>Save changes</Button>
        </div>
      </div>
    </form>
  );
}
