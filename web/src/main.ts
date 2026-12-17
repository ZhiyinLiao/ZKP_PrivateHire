import { names, maskOf } from "../../shared/certificates.js";
import { comparison } from "./compare.js";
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
const multi = location.pathname.startsWith("/certs/");
const base = multi ? "/certs" : "";
const badges = (mask: number) => names.filter((_, i) => mask & (1 << i)).join(", ");
if (multi) {
  const link = el<HTMLAnchorElement>("switcher");
  link.href = location.pathname.endsWith("/admin") ? "/admin" : "/";
  link.textContent = "← Back to the AWS / Azure demo";
  document.querySelector("h1")!.textContent += " · Selective disclosure";
  document.querySelector("h1 + p")!.textContent =
    "Only experience is required. Applicants choose which certifications to prove. All others stay private.";
  text("certRule", "Optional certifications · " + names.join(", "));
  if (location.pathname.endsWith("/admin")) {
    text(
      "required",
      "Only experience is required. Applicants may hold other credentials they chose to keep private.",
    );
    el("unverified").hidden = true;
  } else {
    text(
      "walletHint",
      "The sample file stays on this device. Only selected certifications are disclosed. You cannot change them after submitting.",
    );
    text("preview", "PLONK proof · Job digest D · Nullifier N · Claims M");
    text("publicInfo", "proof + publicSignals [D, N, M]");
    el("shareHint").hidden = true;
  }
}
async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(
    multi && path.startsWith("/admin/") ? path.replace("/admin/", "/admin/certs/") : base + path,
    {
      ...options,
      credentials: path.startsWith("/admin/") ? "same-origin" : "omit",
    },
  );
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
const message = (e: unknown) =>
  (
    ({
      "400": "Invalid request",
      "401": "Check your admin token",
      "404": "Job not found",
      "409": "This job ID is already in use",
      "410": "Job closed",
      "412": "The policy changed. Refresh jobs.",
      "422": "Invalid proof. Application not saved.",
      "500": "Server error. Try again.",
    }) as Record<string, string>
  )[(e as Error).message] ?? "Check your connection and try again.";
const selector = el<HTMLSelectElement>("jobs");
const statusText = (s: string) => text("status", s);
async function list(preferred: string | undefined, isCurrent: () => boolean) {
  const jobs: JobConfig[] = await request("/jobs");
  // A late refresh must never replace a newer selection.
  if (!isCurrent()) return;
  selector.replaceChildren(
    ...jobs.map((j) => new Option("Job " + j.J + " · " + j.t + " months minimum", j.J)),
  );
  if (jobs.some((j) => j.J === preferred)) selector.value = preferred!;
  if (!jobs.length) selector.add(new Option("No open jobs", ""));
  return selector.value;
}

async function recruiter() {
  const token = field("token");
  let sequence = 0;
  const api = (path: string, options: RequestInit = {}) =>
    request("/admin/" + path, {
      ...options,
      headers: { "X-PrivateHire": "admin", "Content-Type": "application/json", ...options.headers },
    });
  function clear() {
    el("rows").replaceChildren();
    text("count", "—");
    text("reports", "");
  }
  async function login() {
    const key = token.value.trim();
    await api("session", { method: "POST", headers: key ? { Authorization: "Bearer " + key } : {} });
    token.value = "";
    text("sessionHint", "Signed in · Session saved");
  }
  function failure(e: unknown) {
    if ((e as Error).message === "401") text("sessionHint", "Sign in with the token from your terminal.");
    statusText(message(e));
  }
  async function refresh(preferred?: string) {
    const epoch = ++sequence;
    clear();
    try {
      if (token.value) await login();
      if (epoch !== sequence) return;
      const id = await list(preferred, () => epoch === sequence);
      if (epoch !== sequence) return;
      if (!id) {
        statusText("Post a job to start receiving applications.");
        return;
      }
      const { rows, reports } = await api("board/" + id);
      if (epoch !== sequence) return;
      for (const row of rows) {
        const tr = document.createElement("tr");
        const work = row.threshold
          ? "✓ Experience ≥ " + row.threshold + " months"
          : "✓ Experience verified (threshold unavailable)";
        for (const cell of [
          row.id,
          "Verified" +
            (row.version ? " · v" + row.version : "") +
            "\n" +
            work +
            (multi
              ? row.mask
                ? "\n✓ Disclosed · " + badges(row.mask)
                : "\nNo credentials disclosed"
              : "\n✓ AWS or Azure"),
          new Date(row.created_at).toLocaleString("en-US"),
        ]) {
          const td = document.createElement("td");
          td.textContent = cell;
          tr.append(td);
        }
        el("rows").append(tr);
      }
      for (const report of reports) {
        const item = document.createElement("p");
        item.textContent =
          new Date(report.time).toLocaleString("en-US") +
          " · v" +
          report.v +
          " · Self-reported\n" +
          conditions(report.t, report.work, report.cert);
        el("reports").append(item);
      }
      if (!reports.length) text("reports", "No shared results");
      text("count", String(rows.length));
      text("sessionHint", "Signed in · Session saved");
      statusText("Job " + id + " · Up to date");
    } catch (e) {
      if (epoch === sequence) failure(e);
    }
  }
  button("publish").onclick = async () => {
    const epoch = ++sequence;
    try {
      if (token.value) await login();
      if (epoch !== sequence) return;
      const job = await api("jobs", {
        method: "POST",
        body: JSON.stringify({ J: field("jid").value, t: field("months").value }),
      });
      if (epoch === sequence) await refresh(job.J);
    } catch (e) {
      if (epoch === sequence) failure(e);
    }
  };
  button("logout").onclick = async () => {
    sequence++;
    clear();
    token.value = "";
    try {
      await api("session", { method: "DELETE" });
      text("sessionHint", "Signed out");
      statusText("Session forgotten on this browser");
    } catch (e) {
      failure(e);
    }
  };
  button("login").onclick = async () => {
    try {
      await login();
      await refresh(selector.value);
    } catch (e) {
      failure(e);
    }
  };
  selector.onchange = button("refresh").onclick = () => refresh(selector.value);
  token.oninput = () => {
    sequence++;
    clear();
  };
  await refresh();
}
function conditions(t: string, work: boolean, cert: boolean) {
  return (
    "Experience ≥ " +
    t +
    " months " +
    (work ? "✓ Pass" : "✗ Fail") +
    " · " +
    (multi ? "One certification" : "AWS or Azure") +
    " " +
    (cert ? "✓ Pass" : "✗ Fail")
  );
}
async function applicant() {
  const demo = field("demo"),
    view = comparison();
  const picker = el<HTMLFieldSetElement>("picker");
  let reveal = "0";
  if (multi) {
    picker.hidden = false;
    field("pack").onchange = () => text("packName", field("pack").files?.[0]?.name ?? "No file selected");
    demo.checked = true;
    el("wallet").parentElement!.hidden = true;
    text("walletTitle", "Your credentials");
    const claims = names.map((name, i) => {
      const label = document.createElement("label"),
        box = document.createElement("input");
      box.type = "checkbox";
      box.id = "show" + i;
      box.disabled = true;
      label.className = "mode";
      label.append(box, name);
      el("claims").append(label);
      return box;
    });
    const boxes = names.map((name, i) => {
      const label = document.createElement("label"),
        box = document.createElement("input");
      box.type = "checkbox";
      box.id = "cert" + i;
      label.className = "mode";
      label.append(box, name);
      el("choices").append(label);
      return box;
    });
    function changed() {
      claims.forEach((box, i) => {
        box.disabled = !boxes[i].checked;
        if (box.disabled) box.checked = false;
      });
      reveal = String(claims.reduce((m, b, i) => m + (b.checked ? 1 << i : 0), 0));
      text("selectedCount", "Credentials held · " + boxes.filter((b) => b.checked).length);
      text(
        "disclosure",
        Number(reveal)
          ? "The recruiter can verify " + badges(Number(reveal))
          : "Prove experience only. No certifications will be disclosed.",
      );
      abort("Selection changed. Check eligibility again.");
    }
    picker.onchange = changed;
    button("none").onclick = () => {
      boxes.forEach((box) => (box.checked = false));
      changed();
    };
    button("applySample").onclick = async () => {
      const pack = field("pack").files?.[0];
      if (!pack || pack.size > 1000000) {
        statusText("Select local/certificate-samples-v2.json");
        return;
      }
      const current = epoch;
      try {
        const examples = JSON.parse(await pack.text()).wallets;
        if (current !== epoch) return;
        if (!Array.isArray(examples) || examples.length !== 96) throw Error();
        const mask = boxes.reduce((n, b, i) => n + (b.checked ? 1 << i : 0), 0);
        const index = 32 * el<HTMLSelectElement>("experience").selectedIndex + mask;
        const sample = examples[index];
        if (
          maskOf(sample.certCredential.attributes) !== mask ||
          sample.workCredential.attributes.m !== el<HTMLSelectElement>("experience").value
        )
          throw Error();
        await loadWallet(new File([JSON.stringify(sample)], "example.json"));
      } catch {
        if (current === epoch) abort("Invalid sample file. Select local/certificate-samples-v2.json");
      }
    };
  }
  let repeating = false;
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
    worker.postMessage({ action: "check", file: pendingFile, job, reveal });
    pendingFile = undefined;
  }
  function hideFailure() {
    el("failure").hidden = true;
    button("share").onclick = null;
    text("reason", "");
  }
  function reset() {
    hideFailure();
    view.clear();
    repeating = false;
    pendingFile = undefined;
    ready = false;
    epoch++;
    worker?.terminate();
    worker = undefined;
    body = "";
    el("claimPreview").hidden = true;
    generate.disabled = send.disabled = cancel.disabled = true;
    text("payload", "The full JSON request will appear here.");
    text("bytes", "—");
    text("elapsed", "—");
    text("check", "Not checked");
    file.value = "";
    text("walletName", "No file selected");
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
      if (worker === active) abort("Local computation failed. Check available memory.");
    };
    active.onmessage = ({ data }) => {
      if (worker !== active) return;
      if (data.kind === "ready") {
        picker.disabled = demo.disabled = file.disabled = false;
        text("resource", "Assets verified. You can go offline.");
        ready = true;
        checkWhenReady();
        return;
      }
      if (data.kind === "eligible") {
        text("check", "Valid credentials · Eligible");
        generate.disabled = false;
        statusText("Checks passed. Ready to prove.");
        if (repeating) generate.click();
        return;
      }
      active.terminate();
      worker = undefined;
      file.value = "";
      text("walletName", "No file selected");
      cancel.disabled = true;
      if (data.kind === "error") {
        view.clear();
        repeating = false;
        text("check", data.message === "Ineligible" ? "Valid credentials · Ineligible" : data.message);
        if (data.message === "Ineligible" && job) {
          const { J, v, t } = job;
          const { work, cert } = data;
          el("failure").hidden = false;
          text(
            "reason",
            multi
              ? "Experience below " + t + " months. Certifications are optional."
              : conditions(t, work, cert),
          );
          const share = button("share");
          share.hidden = multi || !demo.checked;
          share.disabled = false;
          const current = epoch;
          share.onclick = async () => {
            share.disabled = true;
            try {
              await request("/demo/check", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ J, v, work, cert }),
              });
              if (epoch === current) statusText("Results shared. No application submitted.");
            } catch (e) {
              if (epoch === current) {
                share.disabled = false;
                statusText(message(e));
              }
            }
          };
        }
        statusText(data.message);
        return;
      }
      body = JSON.stringify(data.packet);
      if (multi) {
        const mask = Number(data.packet.publicSignals[2]);
        text(
          "claimPreview",
          "M = " + mask + " · " + (mask ? "Selected claims · " + badges(mask) : "No credentials disclosed"),
        );
        el("claimPreview").hidden = false;
      }
      text("payload", body);
      repeating = false;
      view.record(body, job!.J);
      text("bytes", data.bytes + " B");
      text("elapsed", duration(data.ms));
      send.disabled = false;
      statusText("Proof ready. Review before submitting.");
    };
    return active;
  }
  async function choose(reload = false) {
    const previous = selector.value;
    reset();
    job = undefined;
    picker.disabled = demo.disabled = file.disabled = true;
    text("rule", "Loading job…");
    text("version", "Eligibility");
    const current = epoch;
    try {
      const id = reload ? await list(previous, () => current === epoch) : previous;
      if (current !== epoch) return;
      if (!id) {
        text("rule", "No open jobs");
        statusText("Refresh after a recruiter posts a job.");
        return;
      }
      const next: JobConfig = await request("/jobs/" + id);
      if (current !== epoch) return;
      if (next.circuitId !== pin.circuitId || next.depth !== pin.depth) {
        text("rule", "Job unavailable");
        statusText("Circuit version mismatch");
        return;
      }
      job = next;
      text("rule", next.t + " months or more");
      text("version", "Job " + next.J + " · Policy v" + next.v);
      statusText(
        multi ? "Choose experience and credentials, then check eligibility." : "Select a wallet file.",
      );
      start();
    } catch (e) {
      if (current === epoch) statusText(message(e));
    }
  }
  async function asset(key: "wasm" | "zkey") {
    const res = await fetch(base + "/zk/" + key);
    if (!res.ok) throw Error("download");
    const bytes = await res.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== pin.sha256[key]) throw Error("checksum");
    return new Uint8Array(bytes);
  }
  demo.onchange = () => abort("Mode changed. Check eligibility again.");
  button("clearDemo").onclick = () => {
    if (multi) {
      field("pack").value = "";
      text("packName", "No file selected");
      button("none").click();
    }
    abort("Demo cleared. Check eligibility again.");
  };
  view.again.onclick = () => {
    if (!job || !body || view.again.disabled) return;
    repeating = true;
    send.disabled = true;
    cancel.disabled = false;
    pendingFile = view.repeat();
    start();
    statusText("Checking both credentials locally…");
  };
  file.onchange = () => loadWallet(file.files?.[0]);
  async function loadWallet(selected?: File) {
    if (!selected || !job) return;
    if (body || !cancel.disabled || !el("failure").hidden) reset();
    hideFailure();
    if (!multi) text("walletName", selected.name);
    if (selected.size > 65536) {
      abort("Wallet file too large");
      return;
    }
    cancel.disabled = false;
    statusText("Checking both credentials locally…");
    if (demo.checked) {
      const current = epoch;
      try {
        const raw = await selected.text();
        if (current !== epoch) return;
        pendingFile = view.snapshot(raw);
      } catch {
        if (current === epoch) abort("Cannot read wallet");
        return;
      }
    } else pendingFile = selected;
    if (!worker) start();
    checkWhenReady();
  }
  cancel.onclick = () => abort("Cancelled. Local proof data cleared.");
  generate.onclick = () => {
    generate.disabled = true;
    statusText("Generating a PLONK proof in this browser…");
    try {
      worker!.postMessage({ action: "prove", wasm, zkey });
    } catch {
      abort("Out of memory");
    }
  };
  send.onclick = async () => {
    if (!job || !body) return;
    if (selector.value !== job.J) {
      abort("Job changed. Refresh jobs.");
      return;
    }
    const current = epoch;
    send.disabled = true;
    view.status("Sending", true);
    statusText("Submitting…");
    try {
      const receipt = await request("/jobs/" + job.J + "/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (epoch === current) {
        view.status("201 · Accepted");
        statusText("Application accepted · " + receipt.id);
      }
    } catch (e) {
      if (epoch !== current) return;
      const code = (e as Error).message;
      view.status(
        code === "409"
          ? "409 · Duplicate application"
          : /^\d{3}$/.test(code)
            ? code
            : "Delivery unconfirmed",
      );
      if (code === "409") statusText("Duplicate application · Already accepted");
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
    if (multi) field("pack").value = "";
    text("packName", "No file selected");
    if (!event.persisted) URL.revokeObjectURL(workerURL);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && workerURL && wasm && zkey) void choose(true);
  });
  const begin = performance.now();
  try {
    const response = await fetch(base + "/worker.js");
    if (!response.ok) throw Error();
    workerURL = URL.createObjectURL(await response.blob());
    [wasm, zkey] = await Promise.all([asset("wasm"), asset("zkey")]);
    text("load", duration(performance.now() - begin));
    button("refresh").disabled = false;
    await choose(true);
  } catch (e) {
    text("resource", "Assets unavailable");
    statusText(
      e instanceof RangeError
        ? "Out of memory"
        : (e as Error).message === "checksum"
          ? "Asset integrity check failed"
          : "Asset loading failed. Reconnect and reload.",
    );
  }
}
if (location.pathname.endsWith("/admin")) recruiter().catch((e) => statusText(message(e)));
else void applicant();
