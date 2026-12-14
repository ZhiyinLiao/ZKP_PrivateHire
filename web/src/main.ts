import type { JobConfig } from "../../shared/protocol.js";
import type { Trust } from "../../wallet/prepare.js";

declare const __PINNED__: Trust & { sha256: { wasm: string; zkey: string } };
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const field = (id: string) => el<HTMLInputElement>(id);
const text = (id: string, value: string) => {
  el(id).textContent = value;
};
const duration = (ms: number) => (ms / 1000).toFixed(2) + " s";
async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(path, { ...options, credentials: "omit" });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
const message = (e: unknown) =>
  (
    ({
      "400": "请求格式无效",
      "401": "请检查管理员令牌",
      "404": "未找到岗位",
      "409": "该岗位编号已使用",
      "410": "岗位已关闭",
      "412": "岗位配置已过期，请刷新岗位",
      "422": "证明无效，申请未保存",
      "500": "服务端错误，请重试",
    }) as Record<string, string>
  )[(e as Error).message] ?? "连接失败，请检查网络";
const selector = el<HTMLSelectElement>("jobs");
const statusText = (s: string) => text("status", s);
async function list(preferred: string | undefined, isCurrent: () => boolean) {
  const jobs: JobConfig[] = await request("/jobs");
  // A late refresh must never replace a newer selection.
  if (!isCurrent()) return;
  selector.replaceChildren(...jobs.map((j) => new Option("岗位 " + j.J + " · " + j.t + " 个月起", j.J)));
  if (jobs.some((j) => j.J === preferred)) selector.value = preferred!;
  if (!jobs.length) selector.add(new Option("暂无开放岗位", ""));
  return selector.value;
}

async function recruiter() {
  const auth = () => ({
    Authorization: "Bearer " + field("token").value,
    "Content-Type": "application/json",
  });
  let sequence = 0;
  async function refresh(preferred?: string) {
    const epoch = ++sequence;
    el("rows").replaceChildren();
    text("count", "—");
    try {
      const id = await list(preferred, () => epoch === sequence);
      if (epoch !== sequence) return;
      if (!id) {
        statusText("发布一个岗位开始收件");
        return;
      }
      const rows = await request("/jobs/" + id + "/applications", { headers: auth() });
      if (epoch !== sequence) return;
      for (const row of rows) {
        const tr = document.createElement("tr");
        for (const cell of [row.id, "已验证", new Date(row.created_at).toLocaleString("zh-CN")]) {
          const td = document.createElement("td");
          td.textContent = cell;
          tr.append(td);
        }
        el("rows").append(tr);
      }
      text("count", String(rows.length));
      statusText("岗位 " + id + " · 已同步");
    } catch (e) {
      if (epoch === sequence) statusText(message(e));
    }
  }
  button("publish").onclick = async () => {
    try {
      const job = await request("/jobs", {
        method: "POST",
        headers: auth(),
        body: JSON.stringify({ J: field("jid").value, t: field("months").value }),
      });
      await refresh(job.J);
    } catch (e) {
      statusText(message(e));
    }
  };
  selector.onchange = button("refresh").onclick = () => refresh(selector.value);
  field("token").oninput = () => {
    sequence++;
    el("rows").replaceChildren();
    text("count", "—");
  };
  await list(undefined, () => sequence === 0);
}

async function applicant() {
  const pin = __PINNED__,
    file = field("wallet"),
    generate = button("generate"),
    send = button("submit"),
    cancel = button("cancel");
  let job: JobConfig | undefined,
    worker: Worker | undefined,
    body = "",
    epoch = 0;
  let wasm: Uint8Array,
    zkey: Uint8Array,
    workerURL = "";
  // A module worker initializes Poseidon asynchronously before installing its handler.
  let pendingFile: File | undefined;
  let ready = false;
  function checkWhenReady() {
    if (!ready || !worker || !pendingFile) return;
    worker.postMessage({ action: "check", file: pendingFile, job });
    pendingFile = undefined;
  }
  function reset() {
    pendingFile = undefined;
    ready = false;
    epoch++;
    worker?.terminate();
    worker = undefined;
    body = "";
    generate.disabled = send.disabled = cancel.disabled = true;
    text("payload", "生成后可检查完整 JSON");
    text("bytes", "—");
    text("elapsed", "—");
    text("check", "尚未检查");
    file.value = "";
  }
  function abort(reason: string) {
    reset();
    statusText(reason);
  }
  function start() {
    ready = false;
    const active = new Worker(workerURL, { type: "module" });
    worker = active;
    active.onerror = (e) => {
      e.preventDefault();
      if (worker === active) abort("本地计算失败，请检查可用内存");
    };
    active.onmessage = ({ data }) => {
      if (worker !== active) return;
      if (data.kind === "ready") {
        file.disabled = false;
        text("resource", "资源已校验，可断网");
        ready = true;
        checkWhenReady();
        return;
      }
      if (data.kind === "eligible") {
        text("check", "两份凭证有效 · 资格符合");
        generate.disabled = false;
        statusText("检查通过，可以生成证明");
        return;
      }
      active.terminate();
      worker = undefined;
      file.value = "";
      cancel.disabled = true;
      if (data.kind === "error") {
        text("check", data.message === "资格不符" ? "两份凭证有效 · 资格不符" : data.message);
        statusText(data.message);
        return;
      }
      body = JSON.stringify(data.packet);
      text("payload", body);
      text("bytes", data.bytes + " B");
      text("elapsed", duration(data.ms));
      send.disabled = false;
      statusText("证明已生成，请检查后提交");
    };
    return active;
  }
  async function choose(reload = false) {
    const previous = selector.value;
    reset();
    job = undefined;
    file.disabled = true;
    text("rule", "正在读取岗位…");
    text("version", "资格要求");
    const current = epoch;
    try {
      const id = reload ? await list(previous, () => current === epoch) : previous;
      if (current !== epoch) return;
      if (!id) {
        text("rule", "暂无开放岗位");
        statusText("等待招聘方发布岗位后刷新");
        return;
      }
      const next: JobConfig = await request("/jobs/" + id);
      if (current !== epoch) return;
      if (next.circuitId !== pin.circuitId || next.depth !== pin.depth) {
        text("rule", "此岗位不可用");
        statusText("电路版本不匹配");
        return;
      }
      job = next;
      text("rule", next.t + " 个月及以上");
      text("version", "岗位 " + next.J + " · 规则 v" + next.v);
      statusText("请选择本地钱包");
      start();
    } catch (e) {
      if (current === epoch) statusText(message(e));
    }
  }
  async function asset(key: "wasm" | "zkey") {
    const res = await fetch("/zk/" + key);
    if (!res.ok) throw Error("download");
    const bytes = await res.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== pin.sha256[key]) throw Error("checksum");
    return new Uint8Array(bytes);
  }
  file.onchange = () => {
    const selected = file.files?.[0];
    if (!selected || !job) return;
    if (body || !cancel.disabled) reset();
    if (selected.size > 65536) {
      abort("钱包文件过大");
      return;
    }
    cancel.disabled = false;
    statusText("正在本地核验两份凭证");
    pendingFile = selected;
    if (!worker) start();
    checkWhenReady();
  };
  cancel.onclick = () => abort("已取消，本地数据已清除");
  generate.onclick = () => {
    generate.disabled = true;
    statusText("正在浏览器中生成 PLONK 证明…");
    try {
      worker!.postMessage({ action: "prove", wasm, zkey });
    } catch {
      abort("内存不足");
    }
  };
  send.onclick = async () => {
    if (!job || !body) return;
    if (selector.value !== job.J) {
      abort("岗位已切换，请刷新岗位");
      return;
    }
    const current = epoch;
    send.disabled = true;
    statusText("正在提交…");
    try {
      const receipt = await request("/jobs/" + job.J + "/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (epoch === current) statusText("申请成功 · " + receipt.id);
    } catch (e) {
      if (epoch !== current) return;
      const code = (e as Error).message;
      if (code === "409") statusText("重复申请 · 已有有效记录");
      else if (["410", "412", "422"].includes(code)) abort(message(e));
      else {
        statusText(message(e));
        send.disabled = false;
      }
    }
  };
  selector.onchange = () => choose();
  button("refresh").onclick = () => choose(true);
  window.addEventListener("pagehide", (event) => {
    reset();
    if (!event.persisted) URL.revokeObjectURL(workerURL);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && workerURL && wasm && zkey) void choose(true);
  });
  const begin = performance.now();
  try {
    const response = await fetch("/worker.js");
    if (!response.ok) throw Error();
    workerURL = URL.createObjectURL(await response.blob());
    [wasm, zkey] = await Promise.all([asset("wasm"), asset("zkey")]);
    text("load", duration(performance.now() - begin));
    button("refresh").disabled = false;
    await choose(true);
  } catch (e) {
    text("resource", "资源不可用");
    statusText(
      e instanceof RangeError
        ? "内存不足"
        : (e as Error).message === "checksum"
          ? "资源校验失败"
          : "资源加载失败，请联网重新加载",
    );
  }
}
if (location.pathname === "/admin") recruiter().catch((e) => statusText(message(e)));
else void applicant();
