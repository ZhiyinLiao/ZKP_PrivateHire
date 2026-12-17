import { maskOf, names } from "../../shared/certificates.js";
const get = (id: string) => document.getElementById(id)!;
function row(key: string, left: unknown, right: unknown) {
  const item = document.createElement("details"),
    label = document.createElement("summary"),
    grid = document.createElement("div");
  const values = [left, right].map((x) => JSON.stringify(x) ?? "—");
  const changed = values[0] !== values[1];
  grid.className = "compareRow" + (changed ? " changed" : "");
  grid.append(key);
  for (const value of values) {
    const short = document.createElement("code"),
      long = document.createElement("code");
    short.className = "short";
    long.className = "long";
    short.textContent = value.length > 20 ? value.slice(0, 10) + "…" + value.slice(-7) : value;
    long.textContent = value;
    grid.append(short, long);
  }
  grid.append(changed ? "Changed" : "Same");
  label.append(grid);
  item.append(label);
  get("fields").append(item);
  return changed;
}
export function comparison() {
  const panel = get("comparison"),
    reveal = get("reveal") as HTMLDetailsElement,
    secret = get("secret") as HTMLDetailsElement;
  const again = get("again") as HTMLButtonElement;
  let source = "",
    first = "",
    state: HTMLElement | undefined;
  function conceal() {
    reveal.open = secret.open = false;
    get("raw").textContent = get("facts").textContent = "";
  }
  reveal.ontoggle = () => {
    if (!reveal.open || !source) return conceal();
    const { workCredential: w, certCredential: c } = JSON.parse(source);
    if (c.attributes.extra !== undefined) {
      const mask = maskOf(c.attributes);
      get("facts").textContent =
        "Experience " +
        w.attributes.m +
        " months · " +
        (names.filter((_, i) => mask & (1 << i)).join(", ") || "No credentials");
      return;
    }
    get("facts").textContent =
      "Experience " +
      w.attributes.m +
      " months · AWS " +
      (c.attributes.a === "1" ? "Yes" : "No") +
      " · Azure " +
      (c.attributes.z === "1" ? "Yes" : "No");
  };
  secret.ontoggle = () => {
    get("raw").textContent = secret.open && reveal.open ? source : "";
  };
  function clear() {
    conceal();
    source = first = "";
    state = undefined;
    panel.hidden = get("diff").hidden = true;
    get("packets").replaceChildren();
    get("fields").replaceChildren();
    get("summary").textContent = "";
  }
  function record(body: string, job: string) {
    if (!source) return;
    panel.hidden = false;
    again.hidden = !!first;
    again.disabled = false;
    const signals = JSON.parse(body).publicSignals;
    if (signals.length === 3) {
      const mask = Number(signals[2]);
      get("publicInfo").textContent =
        "Proof + [D, N, M] · M = " +
        mask +
        " · " +
        (names.filter((_, i) => mask & (1 << i)).join(", ") || "No credentials disclosed");
    }
    get("endpoint").textContent =
      "POST " +
      (location.pathname.startsWith("/certs/") ? "/certs" : "") +
      "/jobs/" +
      job +
      "/applications";
    const detail = document.createElement("details"),
      heading = document.createElement("summary"),
      pre = document.createElement("pre");
    state = document.createElement("span");
    state.textContent = "Not sent";
    heading.append("Proof " + (first ? 2 : 1) + " · ", state, " · View payload");
    pre.textContent = body;
    detail.append(heading, pre);
    get("packets").append(detail);
    if (!first) {
      first = body;
      get("summary").textContent =
        "Generate another proof offline. Only Submit application sends the current proof.";
    } else {
      const a = JSON.parse(first),
        b = JSON.parse(body);
      get("diff").hidden = false;
      const publicChanges = ["Job D", "Nullifier N", "Claims M"]
        .slice(0, a.publicSignals.length)
        .filter((key, i) => row(key, a.publicSignals[i], b.publicSignals[i]));
      const keys = Array.from(new Set([...Object.keys(a.proof), ...Object.keys(b.proof)]));
      const count = keys.filter((k) => row(k, a.proof[k], b.proof[k])).length;
      get("summary").textContent =
        (publicChanges.length
          ? "Check the changed public signals"
          : a.publicSignals.length === 3
            ? "D, N and M match"
            : "D and N match") +
        " · " +
        count +
        " / " +
        keys.length +
        " proof fields changed (orange). The submit button applies to proof 2.";
    }
    panel.scrollIntoView({ block: "start" });
  }
  return {
    clear,
    record,
    again,
    snapshot(value: string) {
      source = value;
      return new File([source], "demo.json");
    },
    repeat() {
      conceal();
      again.disabled = true;
      get("summary").textContent = "Generating a second proof locally…";
      return new File([source], "demo.json");
    },
    status(value: string, busy = false) {
      if (state) {
        state.textContent = value;
        again.disabled = busy;
      }
    },
  };
}
