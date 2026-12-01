export const waterPurifierDefaultPrefix = "yunmi_cn_974468984_lx21";

export const waterPurifierControls = [
  ["holiday_mode", "Holiday Mode", "holiday_mode_p_2_5"],
  ["do_not_disturb", "Do Not Disturb", "do_not_disturb_p_5_12"],
  ["antifreeze_remind", "Antifreeze Reminder", "antifreeze_remind_p_5_13"],
  ["low_temp_rinse", "Low-Temp Rinse", "low_temp_rinse_p_5_14"],
  ["water_guard", "Water Guard", "water_guard_p_17_1"],
  ["child_lock", "Child Lock", "child_lock_p_18_1"],
];

export const waterPurifierSelects = [
  ["rinse_mode", "No Stale Water Mode", "rinse_mode_p_16_1"],
  ["lock_mode", "Child Lock Mode", "lock_mode_p_18_2"],
  ["standby", "Auto Screen Off", "standby_p_20_1", "s"],
];

export const waterPurifierMetrics = [
  ["temperature", "Water Temperature", "temperature_p_2_4"],
  ["tds_in", "Tap Water TDS", "tds_in_p_4_1", "ppm"],
  ["tds_out", "Purified Water TDS", "tds_out_p_4_2", "ppm"],
  ["use_time", "Current Duration", "use_time_p_5_3", "s"],
  ["flow_out", "Current Purified Volume", "flow_out_p_5_4", "mL"],
  ["flow_in", "Current Inlet Volume", "flow_in_p_5_5", "mL"],
  ["cumu_flow_out", "Total Purified Volume", "cumu_flow_out_p_5_8", "mL"],
  ["cumu_flow_in", "Total Inlet Volume", "cumu_flow_in_p_5_9", "mL"],
  ["cumu_time", "Total Usage Time", "cumu_time_p_5_10", "s"],
];

export const waterPurifierFilters = [
  ["ro200g", "RO-200G", "3"],
  ["ro600g", "RO-600G", "9"],
  ["ppc", "PPC", "10"],
];

const sensors = [
  ["status", "Status", "status_p_2_3"],
  ["fault", "Fault", "fault_p_2_1"],
];
const filterSensors = waterPurifierFilters.flatMap(([id, label, siid]) => [
  [`filter_${id}_life`, `${label} Life`, `filter_life_level_p_${siid}_1`, "%"],
  [`filter_${id}_days`, `${label} Days Left`, `filter_left_time_p_${siid}_2`, "d"],
]);
const rows = [
  [waterPurifierControls, "switch"],
  [waterPurifierSelects, "select"],
  [[...sensors, ...waterPurifierMetrics, ...filterSensors], "sensor"],
];

const statusNames = { 待机中: "Standby" };
const optionNames = { 水质优先: "Quality First", 默认模式: "Default", 节水优先: "Water Saving" };
const missing = ["unavailable", "unknown", "", undefined];
const units = Object.fromEntries(rows.flatMap(([list]) => list.map(([key, , , unit]) => [key, unit])));

class WaterPurifierCard extends HTMLElement {
  static getConfigElement() { return document.createElement("water-purifier-card-editor"); }
  static getStubConfig() { return { entity_prefix: waterPurifierDefaultPrefix, name: "Water Purifier" }; }

  setConfig(config) {
    const prefix = config.entity_prefix ?? waterPurifierDefaultPrefix;
    if (typeof prefix !== "string" || !/^[a-z0-9_]+$/.test(prefix)) {
      throw new Error("Entity prefix must contain only lowercase letters, digits and underscores.");
    }
    this.bindings = {};
    for (const [list, domain] of rows) {
      for (const [key, , slug] of list) {
        const value = config[`${key}_entity`] ?? `${domain}.${prefix}_${slug}`;
        if (typeof value !== "string" || !new RegExp(`^${domain}\\.[a-z0-9_]+$`).test(value)) {
          throw new Error(`${key}_entity must be a ${domain} entity.`);
        }
        this.bindings[key] = value;
      }
    }
    this.config = { ...config, entity_prefix: prefix };
    this.pending = new Set();
    this.error = "";
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
    this.update();
  }

  set hass(hass) { this._hass = hass; this.update(); }
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 3 }; }

  state(key) { return this._hass?.states?.[this.bindings[key]]; }
  available(key) { return !missing.includes(this.state(key)?.state); }

  reading(key) {
    const state = this.state(key);
    const raw = state?.state;
    if (typeof raw !== "string" || raw.trim() === "" || !Number.isFinite(Number(raw))) {
      return { value: "Unavailable", unit: "", valid: false };
    }
    const unit = state.attributes?.unit_of_measurement || units[key] || "";
    return {
      value: new Intl.NumberFormat(this._hass?.locale?.language || "en", { maximumFractionDigits: 2 }).format(Number(raw)),
      unit,
      valid: true,
    };
  }

  text(key) {
    const raw = this.state(key)?.state;
    if (missing.includes(raw)) return "Unavailable";
    return statusNames[raw] ?? raw;
  }

  async act(key, domain, service, data, failure) {
    const callService = this._hass?.callService;
    if (!callService || this.pending.has(key) || !this.available(key)) return;
    const pending = this.pending;
    let timer;
    pending.add(key);
    this.error = "";
    this.update();
    try {
      await Promise.race([
        callService(domain, service, { entity_id: this.bindings[key], ...data }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Water purifier request timed out; check the device state before retrying.")), this.serviceTimeout ?? 15000);
        }),
      ]);
    } catch (err) {
      if (pending === this.pending) this.error = err?.message || failure;
    } finally {
      clearTimeout(timer);
      pending.delete(key);
      if (pending === this.pending) this.update();
    }
  }

  toggle(key, on) {
    if (!waterPurifierControls.some(([k]) => k === key)) return Promise.resolve();
    return this.act(key, "switch", on ? "turn_on" : "turn_off", {}, "Unable to update the water purifier.");
  }

  choose(key, option) {
    if (!waterPurifierSelects.some(([k]) => k === key)) return Promise.resolve();
    return this.act(key, "select", "select_option", { option }, "Unable to update the water purifier.");
  }

  lowestFilter() {
    const values = waterPurifierFilters
      .map(([id]) => ({ id, state: this.state(`filter_${id}_life`) }))
      .map(({ state }) => (state && Number.isFinite(Number(state.state)) && state.state !== "" ? Number(state.state) : null))
      .filter((v) => v !== null);
    return values.length ? Math.min(...values) : null;
  }

  update() {
    if (!this.config || !this.shadowRoot) return;
    const root = this.shadowRoot;
    const status = this.text("status");
    const fault = this.state("fault")?.state;
    const faulty = this.available("fault") && Number(fault) !== 0;
    root.querySelectorAll(".status").forEach((node) => { node.textContent = faulty ? `${status} · Fault ${fault}` : status; });
    root.querySelector(".shield").classList.toggle("active", this.available("status") && !faulty);
    root.querySelector(".shield").classList.toggle("fault", faulty);

    const tdsIn = this.reading("tds_in"), tdsOut = this.reading("tds_out"), low = this.lowestFilter();
    const parts = [];
    if (tdsIn.valid && tdsOut.valid) parts.push(`TDS ${tdsIn.value} → ${tdsOut.value}`);
    if (low !== null) parts.push(`Filter ${low}%`);
    root.querySelector(".summary").textContent = parts.join(" · ");

    for (const [key] of waterPurifierControls) {
      const state = this.state(key)?.state;
      const available = this.available(key);
      const busy = this.pending.has(key);
      root.querySelectorAll(`[data-control="${key}"]`).forEach((input) => {
        input.checked = state === "on";
        input.disabled = !available || busy || !this._hass?.callService;
        input.setAttribute("aria-busy", String(busy));
        const label = input.closest("label")?.querySelector(".control-state");
        if (label) label.textContent = busy ? "Updating" : !available ? "Unavailable" : state === "on" ? "On" : "Off";
      });
    }

    for (const [key] of waterPurifierSelects) {
      const select = root.querySelector(`[data-select="${key}"]`);
      const state = this.state(key);
      const busy = this.pending.has(key);
      const options = state?.attributes?.options ?? [];
      const signature = options.join("\u0000");
      if (select.dataset.options !== signature) {
        select.dataset.options = signature;
        select.replaceChildren(...options.map((option) => {
          const node = document.createElement("option");
          node.value = option;
          node.textContent = optionNames[option] ?? option;
          return node;
        }));
      }
      select.value = this.available(key) ? state.state : "";
      select.disabled = !this.available(key) || busy || !this._hass?.callService;
      select.setAttribute("aria-busy", String(busy));
    }

    for (const [key] of waterPurifierMetrics) {
      const row = root.querySelector(`[data-metric="${key}"]`);
      const { value, unit } = this.reading(key);
      row.querySelector(".value").textContent = value;
      row.querySelector(".unit").textContent = unit;
      row.disabled = !this.state(key);
    }

    for (const [id] of waterPurifierFilters) {
      const row = root.querySelector(`[data-filter="${id}"]`);
      const life = this.reading(`filter_${id}_life`), days = this.reading(`filter_${id}_days`);
      row.querySelector(".value").textContent = life.value;
      row.querySelector(".unit").textContent = life.unit;
      row.querySelector(".days").textContent = days.valid ? `${days.value} ${days.unit}`.trim() : "";
      row.classList.toggle("low", life.valid && Number(this.state(`filter_${id}_life`).state) <= 10);
      row.disabled = !this.state(`filter_${id}_life`);
    }

    const alert = root.querySelector('[role="alert"]');
    alert.textContent = this.error;
    alert.hidden = !this.error;
  }

  render() {
    const name = this.config.name || "Water Purifier";
    this.shadowRoot.innerHTML = `<style>:host{display:block;font-family:var(--paper-font-body1_-_font-family,Roboto,sans-serif);letter-spacing:0;color:var(--primary-text-color,#222)}*{box-sizing:border-box}button,input,select{font:inherit}button{color:inherit;cursor:pointer;border:0;background:none}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}button:disabled{cursor:default}.entry{display:flex;align-items:center;gap:12px;width:100%;height:66px;padding:8px 12px;text-align:left;min-width:0;border:1px solid var(--ha-card-border-color,var(--divider-color,#ddd));border-radius:8px;background:var(--ha-card-background,var(--card-background-color,#fff))}.entry .identity{display:flex;align-items:center;gap:12px;flex:1;min-width:0;padding:0;text-align:left}.shield{display:grid;place-items:center;width:32px;height:32px;flex-shrink:0;color:var(--state-icon-color,#999)}.shield ha-icon{--mdc-icon-size:28px}.shield.active{color:var(--info-color,var(--primary-color,#039be5))}.shield.fault{color:var(--error-color,#c62828)}.info{min-width:0;flex:1}.name{font-size:14px;line-height:16px;font-weight:500;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.status{font-size:12px;line-height:15px;color:var(--secondary-text-color,#777)}.summary{display:block;font-size:10px;line-height:13px;color:var(--secondary-text-color,#777);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}dialog{width:380px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 32px);overflow:auto;padding:16px;border:1px solid var(--divider-color,#ddd);border-radius:8px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#222)}dialog::backdrop{background:#0006}header{display:flex;gap:8px;align-items:center;margin-bottom:12px;min-width:0}.title{font-size:16px;font-weight:500;flex:1;min-width:0;overflow-wrap:anywhere}.close,.more-info{width:32px;height:32px;flex-shrink:0;display:grid;place-items:center;border-radius:50%;background:var(--secondary-background-color,#eee)}h3{margin:12px 0 4px;font-size:12px;font-weight:500;text-transform:uppercase;color:var(--secondary-text-color,#777)}.control,.select-row{display:flex;align-items:center;gap:12px;min-height:46px;border-bottom:1px solid var(--divider-color,#eee);font-size:14px}.control{cursor:pointer}.control-name{flex:1;min-width:0;overflow-wrap:anywhere}.control-state{font-size:11px;color:var(--secondary-text-color,#777)}select{max-width:50%;padding:6px 8px;border:1px solid var(--divider-color,#ddd);border-radius:6px;background:var(--card-background-color,#fff);color:inherit}select:disabled{opacity:.45}input[role=switch]{appearance:none;position:relative;flex-shrink:0;width:36px;height:20px;border-radius:10px;background:var(--disabled-color,#aaa);margin:0;cursor:pointer;transition:background .15s}input[role=switch]:before{content:"";position:absolute;width:16px;height:16px;left:2px;top:2px;border-radius:50%;background:#fff;transition:transform .15s}input[role=switch]:checked{background:var(--primary-color,#03a9f4)}input[role=switch]:checked:before{transform:translateX(16px)}input[role=switch]:disabled{opacity:.45;cursor:default}.metric,.filter{display:flex;align-items:baseline;gap:12px;justify-content:space-between;width:100%;padding:7px 0;text-align:left;font-size:12px}.metric-label{flex:1;min-width:0;overflow-wrap:anywhere;color:var(--secondary-text-color,#777)}.reading{font-size:13px;text-align:right;overflow-wrap:anywhere;max-width:55%}.unit,.days{font-size:11px;color:var(--secondary-text-color,#777)}.filter{display:grid;grid-template-columns:72px 1fr 104px;align-items:center}.filter .reading{max-width:none;white-space:nowrap}.bar{height:6px;border-radius:3px;background:var(--secondary-background-color,#eee);overflow:hidden}.bar span{display:block;height:100%;background:var(--success-color,#388e3c)}.filter.low .bar span{background:var(--error-color,#c62828)}footer{display:flex;justify-content:flex-end;margin-top:8px}[role=alert]{color:var(--error-color,#c62828);font-size:12px;overflow-wrap:anywhere;margin-top:12px}[hidden]{display:none!important}</style><button class="entry identity" aria-haspopup="dialog"><span class="shield"><ha-icon icon="mdi:water-check"></ha-icon></span><span class="info"><span class="name"></span><span class="status"></span><span class="summary"></span></span></button><dialog><header><span class="shield"><ha-icon icon="mdi:water-check"></ha-icon></span><span class="title"></span><button class="close" title="Close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button></header><h3>Filters</h3><div class="filters"></div><h3>Settings</h3><div class="controls" role="group" aria-label="Settings"></div><div class="selects"></div><h3>Readings</h3><div class="metrics"></div><div role="alert" hidden></div><footer><button class="more-info" title="More information" aria-label="More information"><ha-icon icon="mdi:information-outline"></ha-icon></button></footer></dialog>`;
    const root = this.shadowRoot, dialog = root.querySelector("dialog");
    const controls = root.querySelector(".controls");
    controls.previousElementSibling.remove();
    const settings = document.createElement("details");
    settings.className = "settings";
    settings.innerHTML = "<summary>Settings</summary>";
    settings.append(controls, root.querySelector(".selects"));
    root.querySelector(".metrics").after(settings);
    const usage = document.createElement("details");
    usage.className = "usage";
    usage.innerHTML = "<summary>Usage details</summary>";
    settings.after(usage);
    const disclosureStyle = document.createElement("style");
    disclosureStyle.textContent = `
      details{border-top:1px solid var(--divider-color,#eee);margin-top:12px}
      summary{cursor:pointer;min-height:44px;padding:12px 0;font-size:13px;font-weight:500}
      summary:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
      .reading{font-variant-numeric:tabular-nums}
      .metric .reading{display:grid;grid-template-columns:9ch 4ch;gap:4px;max-width:none;flex-shrink:0;align-items:baseline}
      .filter{grid-template-columns:minmax(0,1fr) auto}
      .filter .reading{display:grid;grid-template-columns:9ch 2ch 8ch;gap:4px;align-items:baseline}
      .reading .unit{text-align:left;white-space:nowrap}
      .filter.low .reading{color:var(--error-color,#c62828)}
    `;
    root.append(disclosureStyle);
    for (const selector of [".name", ".title"]) {
      const el = root.querySelector(selector);
      el.textContent = name;
      el.title = name;
    }
    dialog.setAttribute("aria-label", name);
    root.querySelector(".entry").onclick = () => dialog.showModal();
    root.querySelector(".close").onclick = () => dialog.close();
    root.querySelector(".more-info").onclick = () => this.moreInfo("status");

    for (const [id, label] of waterPurifierFilters) {
      const row = document.createElement("button");
      row.className = "filter";
      row.dataset.filter = id;
      row.innerHTML = `<span class="metric-label">${label}</span><span class="reading"><span class="value"></span><span class="unit"></span> <span class="days"></span></span>`;
      row.onclick = () => this.moreInfo(`filter_${id}_life`);
      root.querySelector(".filters").append(row);
    }
    for (const [key, label] of waterPurifierControls) {
      const row = document.createElement("label");
      row.className = "control";
      row.innerHTML = `<span class="control-name">${label}</span><span class="control-state"></span><input type="checkbox" role="switch" data-control="${key}" aria-label="${label}">`;
      row.querySelector("input").onchange = (event) => this.toggle(key, event.target.checked);
      root.querySelector(".controls").append(row);
    }
    for (const [key, label] of waterPurifierSelects) {
      const row = document.createElement("label");
      row.className = "select-row";
      row.innerHTML = `<span class="control-name">${label}</span><select data-select="${key}" aria-label="${label}"></select>`;
      row.querySelector("select").onchange = (event) => this.choose(key, event.target.value);
      root.querySelector(".selects").append(row);
    }
    for (const [key, label] of waterPurifierMetrics) {
      const row = document.createElement("button");
      row.className = "metric";
      row.dataset.metric = key;
      row.innerHTML = `<span class="metric-label">${label}</span><span class="reading"><span class="value"></span> <span class="unit"></span></span>`;
      row.onclick = () => this.moreInfo(key);
      root.querySelector(["temperature", "tds_in", "tds_out"].includes(key) ? ".metrics" : "details.usage").append(row);
    }
  }

  moreInfo(key) {
    if (!this.state(key)) return;
    this.shadowRoot.querySelector("dialog").close();
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: this.bindings[key] }, bubbles: true, composed: true }));
  }
}

if (!customElements.get("water-purifier-card")) customElements.define("water-purifier-card", WaterPurifierCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "water-purifier-card",
  name: "Water Purifier",
  description: "Yunmi water purifier with filter life, TDS readings and settings.",
  preview: true,
});
