import { Compass } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { city } from "../data/content";

export function Layout() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const priorPath = useRef(pathname);

  useEffect(() => {
    if (pathname === priorPath.current) return;
    priorPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="site-frame">
      <a className="skip-link" href="#main-content">
        跳到正文
      </a>
      <header className="site-header">
        <div className="container header-inner flex items-center justify-between">
          <Link
            className="wordmark flex items-center gap-3"
            to="/"
            aria-label="时光地图首页"
          >
            <span className="brand-icon">
              <Compass size={22} strokeWidth={1.45} aria-hidden="true" />
            </span>
            <span className="brand-text">
              时光地图<span lang="en">ChronoMap</span>
            </span>
          </Link>
          <nav aria-label="主导航" className="flex items-center">
            <NavLink to="/" end>
              探索
            </NavLink>
            <NavLink to="/images">影像馆</NavLink>
            <NavLink to="/research">史料研究</NavLink>
            <NavLink to="/stories">专题</NavLink>
            <NavLink to="/about">关于</NavLink>
          </nav>
        </div>
      </header>
      <main ref={main} id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container flex flex-wrap items-center justify-between gap-3">
          <span>时光地图 · {city.name}城市档案</span>
          <Link to="/about">关于与资料政策</Link>
        </div>
      </footer>
    </div>
  );
}
