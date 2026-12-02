import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { loadRepository } from "../data/content";
import { Explore } from "../features/explore/Explore";
import { NotFound } from "../shared/NotFound";
import { Layout } from "./Layout";

const PlaceDetail = lazy(() => import("../features/place/PlaceDetail"));
const Stories = lazy(() => import("../features/story/Stories"));
const About = lazy(() => import("./About"));
const Gallery = lazy(() => import("../features/media/Gallery"));
const Research = lazy(() => import("../features/research/Research"));

let repository: ReturnType<typeof loadRepository> | undefined;

export function App() {
  const content = (repository ??= loadRepository());

  return (
    <Suspense
      fallback={
        <main className="container prose-page" role="status">
          正在加载档案…
        </main>
      }
    >
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Explore repository={content} />} />
          <Route path="images" element={<Gallery repository={content} />} />
          <Route path="research" element={<Research repository={content} />} />
          <Route
            path="place/:slug"
            element={<PlaceDetail repository={content} />}
          />
          <Route
            path="stories/:slug?"
            element={<Stories repository={content} />}
          />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
