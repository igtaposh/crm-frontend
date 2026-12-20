import type { Field } from "@/components/RecordForm";

// The query planner already knows the destinations and currency.
export function itineraryFields(fromQuery = false): Field[] {
  const route: Field[] = fromQuery
    ? []
    : [{ name: "destination_ids", required: true, type: "lines" }];
  return [
    { name: "name", required: true },
    { name: "cover_image_link", type: "url" },
    { name: "currency", required: true, readOnly: fromQuery },
    { name: "base_price", required: true, type: "number" },
    ...route,
    { name: "policy_ids" },
    { name: "term_ids" },
    { name: "images_link", type: "lines" },
    { name: "inclusions", type: "lines" },
    { name: "exclusions", type: "lines" },
    { name: "notes", type: "textarea" },
    { name: "days" },
  ];
}
