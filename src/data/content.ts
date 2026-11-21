import { createRepository } from "./repository";
import { validateContent } from "./validate";

export function loadRepository() {
  const content = validateContent({
    places: Object.values(
      import.meta.glob("../../content/places/*.json", {
        eager: true,
        import: "default",
      }),
    ),
    events: Object.values(
      import.meta.glob("../../content/events/*.json", {
        eager: true,
        import: "default",
      }),
    ),
    media: Object.values(
      import.meta.glob("../../content/media/*.json", {
        eager: true,
        import: "default",
      }),
    ),
    stories: Object.values(
      import.meta.glob("../../content/stories/*.json", {
        eager: true,
        import: "default",
      }),
    ),
    sources: Object.values(
      import.meta.glob("../../content/sources/*.json", {
        eager: true,
        import: "default",
      }),
    ),
  });

  return createRepository(content);
}
