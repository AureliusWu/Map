import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { PageMeta } from "./PageMeta";

export function NotFound({ place = false }: { place?: boolean }) {
  const title = place ? "这处地点尚未收录" : "找不到这个页面";
  return (
    <section className="container prose-page">
      <PageMeta
        title={`${title} · 时光地图`}
        description="返回时光地图，继续浏览地点档案。"
      />
      <p className="section-kicker">404</p>
      <h1>{title}</h1>
      <p>请检查链接，或返回探索页浏览已经收录的地点。</p>
      <Link to="/" className="text-link">
        <ArrowLeft size={16} aria-hidden="true" /> 返回探索
      </Link>
    </section>
  );
}
