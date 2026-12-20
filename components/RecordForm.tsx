import { useEffect, useRef, useState } from "react";
import { Plus, Upload, X } from "lucide-react";
import { message } from "@/api/base_url";
import { dateInput, label, type Row, title } from "@/constraints/records";
import Button from "./Button";
import ErrorMessage from "./Error";
import HotelStars from "./HotelStars";
import Input from "./Input";
import ItineraryDays, { newDay, dayPayload } from "./ItineraryDays";
import OrderedList from "./OrderedList";
import RecordSelect from "./RecordSelect";

import {
  ImageUploadError,
  type ImagePurpose,
  uploadImage,
  validImage,
} from "@/api/image_upload";

type UploadedImage = Awaited<ReturnType<typeof uploadImage>>;

type GalleryImage = {
  id: number;
  url: string;
  file: File | null;
  preview: string;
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
  imagePurpose,
  initial = {},
  options = {},
  save,
  submitLabel = "Save changes",
  externalFormId,
  cancel,
  children,
}: {
  fields: Field[];
  imagePurpose?: ImagePurpose;
  initial?: Row;
  options?: Record<string, Row[]>;
  save: (data: Row) => Promise<void>;
  submitLabel?: string;
  externalFormId?: string;
  cancel: () => void;
  children?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [selectedValues, setSelectedValues] = useState<Record<string, string>>(
    {},
  );
  const coverImageInput = useRef<HTMLInputElement>(null);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState("");
  const [coverImageRemoved, setCoverImageRemoved] = useState(false);
  const uploads = useRef(new WeakMap<File, UploadedImage>());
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
    }));
    return images.length
      ? images
      : [
          {
            id: nextGalleryImageId.current++,
            url: "",
            file: null,
            preview: "",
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
  );
  const [days, setDays] = useState<Row[]>(
    () => initial.days ?? (initial.tripStart ? [newDay(1)] : []),
  );
  const [permissions, setPermissions] = useState<string[]>(
    initial.permissions || [],
  );
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget),
      data: Row = {};
    for (const { name, type, required } of fields) {
      const value = String(form.get(name) ?? "");
      if (
        required &&
        ["branch_id", "destinations", "vendor", "operator"].includes(name) &&
        !value
      ) {
        setError(`Please select ${label(name)}`);
        return;
      }
      if (name === "cover_image_link")
        data[name] = coverImageRemoved ? "" : initial[name] || "";
      else if (name === "images_link")
        data[name] = galleryImages.map((image) => image.url).filter(Boolean);
      else if (name === "destination_ids") data[name] = destinations;
      else if (name === "days") {
        const entries = dayPayload(days);
        if (
          new Set(entries.map((day) => day.day_number)).size !== entries.length
        ) {
          setError("Day numbers must be unique.");
          return;
        }
        data.days = entries;
        data.removed_day_ids = (initial.days || [])
          .filter(
            (old: Row) => old.id && !entries.some((day) => day.id === old.id),
          )
          .map((day: Row) => day.id);
      } else if (name === "policy_ids" || name === "term_ids") {
        const selected = form.getAll(name);
        const saved = initial[name];
        if (
          !saved ||
          saved.length !== selected.length ||
          selected.some((id) => !saved.includes(id))
        )
          data[name] = selected;
      } else if (name === "permissions") data[name] = permissions;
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
      if (required && Array.isArray(data[name]) && !data[name].length) {
        setError(`Select at least one item for ${label(name)}`);
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      if (
        galleryImages.filter((image) => image.file).length +
          Number(!!coverImageFile) >
        21
      )
        throw new ImageUploadError("Upload up to 21 new images per save.");
      const proofs: UploadedImage["proof"][] = [];
      async function upload(file: File) {
        if (!imagePurpose) throw new ImageUploadError("Missing image purpose.");
        let image = uploads.current.get(file);
        if (!image || image.expires <= Date.now()) {
          image = await uploadImage(file, imagePurpose, initial.id);
          uploads.current.set(file, image);
        }
        proofs.push(image.proof);
        return image.url;
      }
      if (coverImageFile) data.cover_image_link = await upload(coverImageFile);
      else if (coverImageRemoved) data.cover_image_link = null;
      else delete data.cover_image_link;
      if (fields.some((field) => field.name === "images_link")) {
        const urls: string[] = [];
        for (const image of galleryImages) {
          if (image.file) urls.push(await upload(image.file));
          else if (image.url) urls.push(image.url);
        }
        if (
          JSON.stringify(urls) !==
          JSON.stringify(normalizeImageUrls(initial.images_link))
        )
          data.images_link = urls;
        else delete data.images_link;
      }
      if (proofs.length) data.image_uploads = proofs;
      await save(data);
    } catch (err) {
      setError(err instanceof ImageUploadError ? err.message : message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      id={externalFormId}
      className="grid w-full min-w-0 gap-4 sm:grid-cols-2"
      onSubmit={submit}
    >
      {children}
      {fields.map(({ name, type, choices, required, readOnly }) => {
        const value = initial[name] ?? "";
        const selectedValue =
          selectedValues[name] ??
          (typeof value === "string" || typeof value === "number"
            ? String(value)
            : "");
        const fieldLabel =
          name === "operator" && imagePurpose === "transports"
            ? "Vendor"
            : name === "password_hash" &&
                fields.some((f) => f.name === "password")
              ? "New password"
              : name === "password"
                ? "Current password"
                : label(name);
        const caption = fieldLabel + (required ? " *" : "");
        if (name === "stars" && imagePurpose === "hotels")
          return <HotelStars key={name} initial={Number(value)} />;
        if (name === "days")
          return (
            <ItineraryDays
              key={name}
              days={days}
              change={setDays}
              startDate={initial.tripStart}
            />
          );
        if (name === "policy_ids" || name === "term_ids") {
          const heading = name === "policy_ids" ? "Policies" : "Terms";
          const records = options[name] || [];
          return (
            <fieldset key={name} className="min-w-0">
              <legend className="mb-2 text-[13px] font-medium">
                {heading}
              </legend>
              <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-line bg-panel p-3">
                {records.length === 0 && (
                  <p className="text-xs text-muted">
                    No active {heading.toLowerCase()} available.
                  </p>
                )}
                {records.map((record) => (
                  <label
                    key={record.id}
                    className="flex items-start gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0 accent-primary"
                      name={name}
                      value={record.id}
                      defaultChecked={initial[name]?.includes(record.id)}
                    />
                    <span className="break-words">{record.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }
        if (name === "permissions")
          return (
            <fieldset key={name} className="col-span-full">
              <legend>Permissions *</legend>
              {[...new Set(options.permissions?.map((p) => p.module))].map(
                (module) => (
                  <div
                    key={module}
                    className="border-line flex flex-wrap items-center gap-3 border-b py-3"
                  >
                    <strong className="font-semibold tracking-tight w-28 capitalize">
                      {label(module)}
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
                            checked={permissions.includes(p.id)}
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
        if (name === "destination_ids")
          return (
            <fieldset key={name} className="col-span-full min-w-0">
              <legend className="mb-2 text-[13px] font-medium">
                {caption}
                {imagePurpose !== "transports" && " · Visit order"}
              </legend>
              <OrderedList
                name={label(name)}
                ids={destinations}
                options={options.destination_ids}
                kind="destination"
                change={setDestinations}
              />
            </fieldset>
          );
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
              <div
                className={`grid w-full gap-3 ${imagePurpose === "itineraries" && galleryImages.length > 1 ? "sm:grid-cols-2" : ""}`}
              >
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
                            },
                          ];
                    });
                  };
                  return (
                    <div
                      className={`relative w-full overflow-hidden rounded-xl border border-line bg-panel ${
                        image.preview ? "h-44" : "border-dashed"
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
                        accept="image/jpeg,image/png,image/webp"
                        aria-label={`Choose gallery image ${index + 1}`}
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          if (!file) return;
                          if (!validImage(file)) {
                            setError(
                              "Choose a JPEG, PNG or WebP image up to 5 MB.",
                            );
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
                                ? { ...item, file, preview }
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
                          <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-2 p-3">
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
                            className="flex min-h-24 w-full flex-col items-center justify-center gap-2 bg-canvas text-sm font-medium text-muted transition-colors hover:text-primary focus:outline-2 focus:outline-inset focus:outline-primary disabled:opacity-60"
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
              className={`min-w-0 text-[13px] font-medium grid content-start gap-1.5 ${["inclusions", "exclusions"].includes(name) ? "" : "col-span-full"}`}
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
            <div
              className="col-span-full min-w-0 grid content-start gap-1.5"
              key={name}
            >
              <span className="text-[13px] font-medium">{caption}</span>
              <input
                ref={coverImageInput}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label={caption}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (!file) return;
                  if (!validImage(file)) {
                    setError("Choose a JPEG, PNG or WebP image up to 5 MB.");
                    e.currentTarget.value = "";
                    return;
                  }
                  setCoverImageFile(file);
                  setCoverImageRemoved(false);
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
                    <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-2 p-3">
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
        const optionKind =
          name === "branch_id"
            ? "branch"
            : name === "destinations"
              ? "destination"
              : name === "vendor" || name === "operator"
                ? "name"
                : undefined;
        if (optionKind && options[name])
          return (
            <div
              className="min-w-0 text-[13px] font-medium grid content-start gap-1.5"
              key={name}
            >
              <span>{caption}</span>
              <RecordSelect
                name={name}
                label={fieldLabel}
                value={selectedValue}
                options={options[name]}
                kind={optionKind}
                required={required}
                onChange={(selected) =>
                  setSelectedValues((current) => ({
                    ...current,
                    [name]: selected,
                  }))
                }
              />
            </div>
          );
        if (choices || options[name])
          return (
            <label
              className={`min-w-0 text-[13px] font-medium grid content-start gap-1.5 ${fields.length === 1 ? "col-span-full" : ""}`}
              key={name}
            >
              {caption}
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name={name}
                key={name === "role_id" ? initial.role_id : name}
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
          <div
            key={name}
            className={
              (name === "name" && imagePurpose === "itineraries") ||
              (name === "title" && fields.length === 2) ||
              fields.length === 1
                ? "col-span-full"
                : "min-w-0"
            }
          >
            <Input
              name={name}
              label={fieldLabel + (type === "uuid" ? " ID" : "")}
              type={type === "uuid" ? "text" : type}
              required={required && !clear}
              readOnly={readOnly}
              min={type === "number" ? 0 : undefined}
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
                ["amount", "distance_km"].includes(name) ? "any" : undefined
              }
              defaultValue={type === "date" ? dateInput(value) : value}
              placeholder={clear ? "Leave blank to unassign" : undefined}
            />
          </div>
        );
      })}
      <div className="col-span-full grid min-w-0 grid-cols-1 gap-3 record-actions">
        <ErrorMessage text={error} />
        {!externalFormId && (
          <div className="flex flex-wrap items-center gap-3 justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={cancel}
            >
              Cancel
            </Button>
            <Button loading={busy}>{submitLabel}</Button>
          </div>
        )}
      </div>
    </form>
  );
}
