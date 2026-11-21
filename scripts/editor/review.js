const form = document.getElementById("import-form");
const list = document.getElementById("review-list");
const status = document.getElementById("review-status");
const states = {
  pending: "待审核",
  accepted: "审核通过",
  declined: "已退回",
  withdrawn: "已撤回",
};
const actions = {
  accepted: "通过",
  declined: "退回",
  withdrawn: "撤回",
};

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function send(path, method, body) {
  return request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function appendText(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

async function draw() {
  const submissions = await request("/api/contributions");
  list.replaceChildren();
  if (!submissions.length) appendText(list, "li", "暂无待处理的投稿记录");
  for (const {
    contribution,
    status: state,
    reviews,
    revision,
  } of submissions) {
    const row = document.createElement("li");
    const kind = contribution.kind === "correction" ? "纠错" : "补充";
    appendText(row, "h3", `${states[state]} · ${kind}`);
    appendText(row, "p", `地点 ${contribution.placeId}`);
    appendText(row, "p", contribution.message);
    const source = appendText(row, "a", "查看提交的来源");
    source.href = contribution.sourceUrl;
    source.target = "_blank";
    source.rel = "noreferrer";
    if (reviews.length) {
      const history = document.createElement("ol");
      for (const { decision, note, at } of reviews) {
        appendText(
          history,
          "li",
          `${states[decision]} · ${note} · ${new Date(at).toLocaleString("zh-CN")}`,
        );
      }
      row.append(history);
    }
    if (state !== "withdrawn") {
      const decisionForm = document.createElement("form");
      const label = appendText(decisionForm, "label", "审核意见");
      const note = document.createElement("input");
      note.required = true;
      note.maxLength = 1000;
      label.append(note);
      const options =
        state === "pending"
          ? ["accepted", "declined", "withdrawn"]
          : ["withdrawn"];
      for (const option of options) {
        const button = appendText(decisionForm, "button", actions[option]);
        button.value = option;
      }
      decisionForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!event.submitter) return;
        try {
          await send(`/api/contributions/${contribution.id}`, "PUT", {
            revision,
            decision: event.submitter.value,
            note: note.value,
          });
          status.textContent = "审核决定已保存";
          await draw();
        } catch (error) {
          status.textContent = error.message;
        }
      });
      row.append(decisionForm);
    }
    list.append(row);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = form.querySelector("input").files[0];
  if (!file) return;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    if (file.size > 16_384) throw new Error("投稿文件最多 16 KB");
    await send("/api/contributions", "POST", JSON.parse(await file.text()));
    form.reset();
    status.textContent = "投稿已进入审核队列";
    await draw();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

draw().catch((error) => {
  status.textContent = error.message;
});
