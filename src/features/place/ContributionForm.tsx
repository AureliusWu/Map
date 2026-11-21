import { useState, type FormEvent } from "react";
import { contributionSchema } from "../../domain/contribution";

export function ContributionForm({ placeId }: { placeId: string }) {
  const [status, setStatus] = useState("");
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const result = contributionSchema.safeParse({
      version: 1,
      id: crypto.randomUUID(),
      placeId,
      kind: values.get("kind"),
      message: values.get("message"),
      sourceUrl: values.get("sourceUrl"),
    });
    if (!result.success) {
      setStatus("请填写说明，并检查来源链接是否为公开的完整网址。");
      return;
    }
    const content = new Blob([JSON.stringify(result.data, null, 2) + "\n"], {
      type: "application/json",
    });
    const url = URL.createObjectURL(content);
    const download = document.createElement("a");
    download.href = url;
    download.download = `chronomap-${result.data.id}.json`;
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("已生成投稿文件，可交给项目编辑审核。");
  }

  return (
    <details className="paper-panel contribution-panel">
      <summary>提交纠错或补充</summary>
      <p>
        将说明和公开资料链接整理为投稿文件，再交给项目编辑。请省略联系方式和其他个人信息。
      </p>
      <form onSubmit={prepare}>
        <label>
          投稿类型
          <select name="kind">
            <option value="correction">纠错</option>
            <option value="addition">补充资料</option>
          </select>
        </label>
        <label>
          说明
          <textarea name="message" required maxLength={2000} />
        </label>
        <label>
          公开资料链接
          <input type="url" name="sourceUrl" required maxLength={2048} />
        </label>
        <button type="submit">下载投稿文件</button>
        <p role="status">{status}</p>
      </form>
    </details>
  );
}
