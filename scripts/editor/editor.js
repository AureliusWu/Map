const find = (id) => document.getElementById(id);
const kind = find("kind");
const record = find("record");
const form = find("form");
const fields = find("fields");
const status = find("status");
const audit = find("audit");
const submit = form.querySelector("button");
const labelFor = (entry) => entry.name ?? entry.title;
const field = (name, label, type = "text", extra = {}) => ({
  name,
  label,
  type,
  ...extra,
});
const optional = (name, label, type = "text") =>
  field(name, label, type, { optional: true });
const nullable = (name, label) =>
  field(name, label, "text", { optional: true, nullable: true });
const select = (name, label, options) =>
  field(name, label, "select", { options });
const sources = field("sourceIds", "史料来源（可多选）", "sources");
const places = field("placeId", "所属地点", "places");
const time = {
  unknown: "待考",
  exact: "明确年份",
  approximate: "约略年份",
  range: "起止年份",
};
const review = [
  select("verificationStatus", "核验状态", {
    draft: "待核验",
    verified: "已核验",
    disputed: "存在争议",
  }),
  field("lastVerifiedAt", "核验日期", "date", {
    optional: true,
    nullable: true,
  }),
];
const timeFields = [
  select("precision", "时间精度", time),
  optional("startYear", "开始年份", "number"),
  optional("endYear", "结束年份", "number"),
].map((definition) => ({ ...definition, time: true }));
const definitions = {
  places: [
    field("slug", "页面路径"),
    field("name", "名称"),
    optional("aliases", "别名（每行一个）", "lines"),
    field("summary", "摘要", "textarea"),
    field("description", "档案正文", "textarea"),
    select("category", "地点类别", {
      museum: "博物馆",
      infrastructure: "城市设施",
      district: "街区",
      architecture: "建筑",
      site: "遗址与纪念地",
    }),
    optional("address", "地址"),
    optional("districts", "所在区（每行输入一个）", "lines"),
    optional("recordedPeriod", "名录记载年代"),
    ...timeFields,
    sources,
    ...review,
  ],
  events: [
    places,
    field("title", "事件标题"),
    field("description", "事件正文", "textarea"),
    select("category", "事件类别", {
      construction: "建设",
      meeting: "会议",
      relocation: "迁移",
      opening: "开放",
      renaming: "更名",
      protection: "保护",
      renewal: "更新",
    }),
    ...timeFields,
    sources,
    ...review,
  ],
  sources: [
    field("title", "史料标题"),
    field("institution", "发布机构"),
    field("url", "史料链接", "url"),
    field("accessedAt", "访问日期", "date"),
    select("type", "史料类型", {
      primary: "原始资料",
      institutional: "机构资料",
      press: "媒体报道",
      other: "其他",
    }),
    optional("archiveId", "档案号"),
    optional("notes", "备注", "textarea"),
  ],
  media: [
    places,
    field("title", "影像标题"),
    ...timeFields,
    field("originalUrl", "原图链接", "url"),
    field("referenceUrl", "来源或权利声明链接", "url"),
    nullable("author", "作者"),
    nullable("rightsHolder", "权利人"),
    nullable("license", "许可名称"),
    optional("licenseUrl", "许可条款链接", "url"),
    nullable("attribution", "署名文本"),
    optional("modifications", "修改说明"),
    optional("localPath", "本地相对网址（需另行添加文件）"),
    optional("width", "图片宽度（像素）", "number"),
    optional("height", "图片高度（像素）", "number"),
    field("reuseAllowed", "已核实允许复用", "checkbox"),
    select("viewMatch", "视角匹配情况", {
      unknown: "待核验",
      approximate: "大致相同",
      matched: "已匹配",
    }),
    sources,
  ],
};

let snapshot;
let saving = false;
let dirty = false;
function showStatus(message) {
  status.textContent = message;
}

function addOption(control, value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  control.append(option);
}

function drawRecords(selected = "") {
  record.replaceChildren();
  addOption(record, "", "新增记录");
  for (const entry of snapshot.content[kind.value]) {
    addOption(record, entry.id, labelFor(entry));
  }
  record.value = selected;
  drawForm();
}

function drawForm() {
  const entry = snapshot.content[kind.value].find(
    ({ id }) => id === record.value,
  );
  const timeValue = entry?.[kind.value === "places" ? "existence" : "time"];
  const idField = field("id", "记录 ID（小写字母、数字和连字符）");
  fields.replaceChildren();
  for (const definition of [idField, ...definitions[kind.value]]) {
    const { name, label, type, options, optional } = definition;
    const group = document.createElement("label");
    group.textContent = label;
    const value = definition.time ? timeValue?.[name] : entry?.[name];
    const choices =
      type === "select" || type === "sources" || type === "places";
    const isTextArea = type === "textarea" || type === "lines";
    const control = document.createElement(
      choices ? "select" : isTextArea ? "textarea" : "input",
    );
    control.name = name;
    control.required = !optional && type !== "checkbox";
    if (type === "select") {
      for (const [key, title] of Object.entries(options))
        addOption(control, key, title);
      control.value = value ?? Object.keys(options)[0];
    } else if (type === "sources" || type === "places") {
      control.multiple = type === "sources";
      if (type === "places") addOption(control, "", "选择地点");
      for (const item of snapshot.content[type]) {
        addOption(control, item.id, labelFor(item));
      }
      const selected = Array.isArray(value) ? value : [value];
      for (const option of control.options)
        option.selected = selected.includes(option.value);
    } else {
      if (!isTextArea) control.type = type;
      if (type === "checkbox") control.checked = value ?? false;
      else
        control.value = Array.isArray(value) ? value.join("\n") : (value ?? "");
      if (name === "id") {
        control.pattern = "[a-z0-9]+(-[a-z0-9]+)*";
        control.readOnly = Boolean(entry);
      }
      if (type === "number") control.min = "1";
    }
    group.append(control);
    fields.append(group);
  }
  refreshTimeFields();
}

function refreshTimeFields() {
  const { precision, startYear, endYear } = form.elements;
  if (!precision) return;
  for (const control of [startYear, endYear]) {
    control.closest("label").hidden = precision.value === "unknown";
    control.disabled = precision.value === "unknown";
    control.required =
      !control.disabled &&
      (control === startYear || precision.value === "range");
  }
}

function drawAudit() {
  audit.replaceChildren();
  for (const item of snapshot.content.media) {
    const row = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = item.title;
    const details = document.createElement("p");
    const summary = item.reuseAllowed
      ? [
          item.localPath
            ? "允许复用 · 已登记本地路径"
            : "允许复用 · 尚无本地文件",
          item.license,
          item.attribution,
        ]
          .filter(Boolean)
          .join(" · ")
      : "许可待核验，仅记录来源";
    details.textContent = summary;
    const link = document.createElement("a");
    link.href = item.referenceUrl;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "查看来源与许可";
    row.append(title, details, link);
    audit.append(row);
  }
}

function applyForm(content) {
  const items = content[kind.value];
  const index = items.findIndex(({ id }) => id === record.value);
  const old = items[index];
  const entry = { ...old, id: form.elements.id.value.trim() };
  const date = {};
  for (const definition of definitions[kind.value]) {
    const { name, type, optional, nullable } = definition;
    const control = form.elements[name];
    const target = definition.time ? date : entry;
    if (control.disabled) continue;
    const value = control.value.trim();
    if (type === "sources")
      target[name] = [...control.selectedOptions].map((option) => option.value);
    else if (type === "checkbox") target[name] = control.checked;
    else if (type === "lines" && name === "districts" && !value)
      delete target[name];
    else if (type === "lines")
      target[name] = value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    else if (!value && optional) {
      if (nullable) target[name] = null;
      else delete target[name];
    } else target[name] = type === "number" ? Number(value) : value;
  }
  if (kind.value === "places") {
    entry.existence = date;
    entry.historicalNames ??= [];
    entry.eventIds ??= [];
    entry.mediaIds ??= [];
  }
  if (kind.value === "events" || kind.value === "media") {
    entry.time = date;
    if (kind.value === "media") entry.type = "image";
    const refs = kind.value === "events" ? "eventIds" : "mediaIds";
    if (entry.placeId !== old?.placeId) {
      const previous = content.places.find(({ id }) => id === old?.placeId);
      if (previous)
        previous[refs] = previous[refs].filter((id) => id !== entry.id);
      const next = content.places.find(({ id }) => id === entry.placeId);
      next[refs].push(entry.id);
    }
  }
  if (index === -1) items.push(entry);
  else items[index] = entry;
  return entry;
}

function confirmDiscard() {
  return !dirty || window.confirm("放弃当前未保存的修改？");
}

let selectedKind = kind.value;
let selectedRecord = "";
kind.addEventListener("change", () => {
  if (!confirmDiscard()) {
    kind.value = selectedKind;
    return;
  }
  dirty = false;
  selectedKind = kind.value;
  selectedRecord = "";
  drawRecords();
  showStatus("");
});
record.addEventListener("change", () => {
  if (!confirmDiscard()) {
    record.value = selectedRecord;
    return;
  }
  dirty = false;
  selectedRecord = record.value;
  drawForm();
  showStatus("");
});
form.addEventListener("input", () => {
  dirty = true;
  refreshTimeFields();
});
window.addEventListener("beforeunload", (event) => {
  if (dirty) event.preventDefault();
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!snapshot || saving) return;
  saving = true;
  kind.disabled = record.disabled = submit.disabled = fields.inert = true;
  try {
    const content = structuredClone(snapshot.content);
    const entry = applyForm(content);
    const response = await fetch("/api/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revision: snapshot.revision, content }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    snapshot = { revision: result.revision, content };
    dirty = false;
    selectedRecord = entry.id;
    drawRecords(selectedRecord);
    drawAudit();
    showStatus("已保存到本地");
  } catch (error) {
    showStatus(error.message);
  } finally {
    saving = false;
    kind.disabled = record.disabled = submit.disabled = fields.inert = false;
  }
});

kind.disabled = record.disabled = submit.disabled = true;
try {
  const response = await fetch("/api/catalog");
  if (!response.ok) throw new Error("无法读取本地档案");
  snapshot = await response.json();
  drawRecords();
  drawAudit();
  kind.disabled = record.disabled = submit.disabled = false;
} catch (error) {
  showStatus(error.message);
}
