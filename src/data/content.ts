import rawCity from "@city-data/city.json";
import { citySchema } from "../domain/schema";
import { createRepository } from "./repository";
import { validateContent } from "./validate";

export const city = citySchema.parse(rawCity);

export function loadRepository() {
  const content = validateContent(
    {
      places: Object.values(
        import.meta.glob("@city-data/places/*.json", {
          eager: true,
          import: "default",
        }),
      ),
      events: Object.values(
        import.meta.glob("@city-data/events/*.json", {
          eager: true,
          import: "default",
        }),
      ),
      media: Object.values(
        import.meta.glob("@city-data/media/*.json", {
          eager: true,
          import: "default",
        }),
      ),
      stories: Object.values(
        import.meta.glob("@city-data/stories/*.json", {
          eager: true,
          import: "default",
        }),
      ),
      sources: Object.values(
        import.meta.glob("@city-data/sources/*.json", {
          eager: true,
          import: "default",
        }),
      ),
    },
    city.districts,
  );

  return createRepository(content, city.districts, city.districtGroups);
}
