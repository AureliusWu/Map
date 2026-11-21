import { Component } from "react";
import type { ReactNode } from "react";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <main className="container prose-page">
          <h1>档案加载失败</h1>
          <p>请重新载入页面。若问题持续，可返回探索页重试。</p>
          <div className="flex flex-wrap gap-5">
            <button
              type="button"
              className="text-link"
              onClick={() => window.location.reload()}
            >
              重新载入
            </button>
            <a href="/" className="text-link">
              返回探索
            </a>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
