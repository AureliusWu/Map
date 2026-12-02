import { Link2 } from "lucide-react";
import { useState } from "react";

export function CopyPageLink({ path }: { path: string }) {
  const [result, setResult] = useState<{ url: string; copied: boolean }>();

  async function copyLink() {
    const url = new URL(
      `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`,
      window.location.origin,
    ).href;
    try {
      await navigator.clipboard.writeText(url);
      setResult({ url, copied: true });
    } catch {
      setResult({ url, copied: false });
    }
  }

  return (
    <div className="page-share">
      <button
        type="button"
        className="text-link page-share-button"
        onClick={copyLink}
      >
        <Link2 size={16} aria-hidden="true" /> 复制页面链接
      </button>
      <span role="status">
        {result && (result.copied ? "链接已复制" : "请手动复制链接")}
      </span>
      {result && !result.copied && (
        <input
          type="url"
          aria-label="页面链接"
          value={result.url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
