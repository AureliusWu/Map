import { ArrowUpRight, Search } from "lucide-react";
import { useEffect, useMemo, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { city } from "../../data/content";
import type { PlaceRepository } from "../../data/repository";
import {
  createResearchIndex,
  researchDataPath,
  researchKinds,
  type ResearchKind,
  type ResearchRecord,
} from "../../data/research";
import { formatTime } from "../../domain/time";
import { CopyPageLink } from "../../shared/CopyPageLink";
import { PageMeta } from "../../shared/PageMeta";

const kinds: Record<ResearchKind, string> = {
  place: "地点",
  event: "事件",
  image: "影像",
  story: "专题",
  source: "出处",
};
const relationLabels = {
  "event-place": ["所属地点", "收录事件"],
  "image-place": ["所属地点档案", "收录影像"],
  "story-place": ["专题站点", "收录于专题"],
  "story-event": ["专题选读事件", "选读于专题"],
  "supported-by": ["资料出处", "引用此出处"],
  "related-event": ["关联事件", "关联事件"],
} as const;
const pageSize = 8;

export default function Research({
  repository,
}: {
  repository: PlaceRepository;
}) {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const query = params.get("q") ?? "";
  const kind = researchKinds.find((item) => item === params.get("type"));
  const recordId = params.get("record");
  const index = useMemo(
    () => createResearchIndex(repository.readResearchData(city)),
    [repository],
  );
  const matches = useMemo(
    () => index.search(query, kind),
    [index, query, kind],
  );
  const maxPage = Math.max(1, Math.ceil(matches.length / pageSize));
  const requestedPage = Number(params.get("page"));
  const page = Number.isInteger(requestedPage)
    ? Math.min(Math.max(1, requestedPage), maxPage)
    : 1;
  const focus = recordId
    ? index.find(recordId)
    : ((!kind && !query && city.id === "wuhan"
        ? index.find("wuhan-yangtze-bridge-opened")
        : undefined) ?? matches[0]);
  const records = matches.slice((page - 1) * pageSize, page * pageSize);
  const relations = focus ? index.neighbors(focus.id) : [];
  const groups = new Map<string, typeof relations>();
  for (const entry of relations) {
    const label = relationLabels[entry.link.kind][entry.outgoing ? 0 : 1];
    const entries = groups.get(label);
    if (entries) entries.push(entry);
    else groups.set(label, [entry]);
  }

  useEffect(() => {
    if (hash !== "#research-focus" || !focus) return;
    const frame = requestAnimationFrame(() => {
      const pane = document.getElementById("research-focus");
      pane?.focus({ preventScroll: true });
      pane?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus, hash]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    const value = String(fields.get("q") ?? "").trim();
    const filter = String(fields.get("type") ?? "");
    if (value) next.set("q", value);
    if (filter) next.set("type", filter);
    setParams(next);
  }

  function showPage(number: number) {
    const next = new URLSearchParams(params);
    if (number > 1) next.set("page", String(number));
    else next.delete("page");
    setParams(next);
  }

  function recordLink(record: ResearchRecord) {
    const next = new URLSearchParams(params);
    next.set("record", record.id);
    return {
      pathname: "/research",
      search: next.toString(),
      hash: "#research-focus",
    };
  }

  function recordMeta(record: ResearchRecord) {
    const place = record.placeId
      ? index.find(record.placeId)?.title
      : undefined;
    return [kinds[record.kind], record.time && formatTime(record.time), place]
      .filter(Boolean)
      .join(" · ");
  }

  return (
    <div className="container research-page">
      <PageMeta
        title={`${city.name}史料研究 · 时光地图`}
        description={`查询${city.name}的地点、事件、影像与来源，查看档案间已核验的关联。`}
      />
      <section className="hero research-hero" aria-labelledby="research-title">
        <h1 id="research-title">史料研究</h1>
        <p>沿着{city.name}的地点、事件和影像，找到原始出处。</p>
      </section>
      <form
        className="research-form"
        role="search"
        aria-label="史料检索"
        onSubmit={search}
        key={JSON.stringify([query, kind])}
      >
        <label className="research-query">
          关键词与年份
          <input
            name="q"
            type="search"
            defaultValue={query}
            maxLength={100}
            placeholder={
              city.id === "wuhan" ? "例如 大智门 1911" : "地点旧称、事件或年份"
            }
          />
        </label>
        <label>
          资料类型
          <select name="type" defaultValue={kind ?? ""}>
            <option value="">全部资料</option>
            {researchKinds.map((type) => (
              <option value={type} key={type}>
                {kinds[type]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="research-search-button">
          <Search size={17} aria-hidden="true" /> 检索
        </button>
      </form>
      {city.id === "wuhan" && (
        <nav className="research-examples" aria-label="研究示例">
          {["长江大桥 1957", "大智门 1911", "江汉关 1924–1931"].map(
            (example) => (
              <Link
                key={example}
                to={{
                  pathname: "/research",
                  search: new URLSearchParams({ q: example }).toString(),
                }}
              >
                {example}
              </Link>
            ),
          )}
        </nav>
      )}
      <div className="research-columns">
        <section
          className="paper-panel research-results"
          aria-labelledby="research-results-title"
        >
          <div className="research-section-head">
            <h2 id="research-results-title">检索结果</h2>
            <span role="status" className="result-count">
              {matches.length} 条资料
            </span>
          </div>
          {records.length ? (
            <ul className="research-records">
              {records.map((record) => (
                <li key={record.id}>
                  <Link
                    to={recordLink(record)}
                    aria-current={focus?.id === record.id ? "true" : undefined}
                  >
                    <span>{recordMeta(record)}</span>
                    <strong>{record.title}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="research-empty">
              没有匹配的资料。可试地点旧称、单一年份或范围。
            </p>
          )}
          {maxPage > 1 && (
            <div className="research-pagination">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => showPage(page - 1)}
              >
                上一页
              </button>
              <span>
                {page} / {maxPage} 页
              </span>
              <button
                type="button"
                disabled={page >= maxPage}
                onClick={() => showPage(page + 1)}
              >
                下一页
              </button>
            </div>
          )}
        </section>
        {focus ? (
          <section className="research-network" aria-label="关联图谱">
            <article
              className="research-primary"
              id="research-focus"
              tabIndex={-1}
            >
              <p className="research-primary-meta">{recordMeta(focus)}</p>
              <h2>{focus.title}</h2>
              {focus.description && <p>{focus.description}</p>}
              <div className="research-primary-actions">
                {focus.kind === "source" ? (
                  <a
                    className="text-link"
                    href={focus.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    打开原始出处 <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    className="text-link"
                    to={focus.href}
                    state={{ researchSearch: recordLink(focus).search }}
                  >
                    打开档案 <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                )}
                <CopyPageLink
                  key={focus.id}
                  path={`/research?record=${focus.id}`}
                />
              </div>
            </article>
            {groups.size > 0 ? (
              <div className="research-branches">
                {[...groups].map(([label, entries]) => (
                  <section
                    className="paper-panel research-branch"
                    key={label}
                    aria-label={label}
                  >
                    <h3>{label}</h3>
                    <ul>
                      {entries.map(({ record, link }) => (
                        <li key={`${link.from}/${link.to}/${link.kind}`}>
                          <Link to={recordLink(record)}>{record.title}</Link>
                          {link.note && (
                            <div className="research-relation-evidence">
                              <p>{link.note}</p>
                              {link.sourceIds.map((id) => {
                                const source = index.find(id);
                                return (
                                  source && (
                                    <a
                                      key={id}
                                      className="text-link"
                                      href={source.href}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      {source.title}
                                    </a>
                                  )
                                );
                              })}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <p className="research-empty">暂无关联条目。</p>
            )}
          </section>
        ) : (
          recordId && (
            <section className="paper-panel">
              <h2>这条资料尚未收录</h2>
              <Link className="text-link" to="/research">
                返回史料研究
              </Link>
            </section>
          )
        )}
      </div>
      <p className="research-download">
        <a
          className="text-link"
          href={`${import.meta.env.BASE_URL}${researchDataPath(city.id).slice(1)}`}
          download
        >
          下载关系数据（JSON）
        </a>
      </p>
    </div>
  );
}
