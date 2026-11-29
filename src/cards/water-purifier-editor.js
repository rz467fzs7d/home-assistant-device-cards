import { waterPurifierControls, waterPurifierDefaultPrefix, waterPurifierFilters, waterPurifierMetrics, waterPurifierSelects } from "./water-purifier-card.js";

const filterSensors = waterPurifierFilters.flatMap(([id, label, siid]) => [
  [`filter_${id}_life`, `${label} Life`, `filter_life_level_p_${siid}_1`],
  [`filter_${id}_days`, `${label} Days Left`, `filter_left_time_p_${siid}_2`],
]);

class WaterPurifierEditor extends HTMLElement {
  setConfig(config) {
    this.config = { ...config };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
  }

  set hass(hass) {
    this._hass = hass;
    this.shadowRoot?.querySelectorAll("ha-selector").forEach((node) => { node.hass = hass; });
  }

  change(key, value) {
    this.config = { ...this.config, [key]: value || undefined };
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this.config }, bubbles: true, composed: true }));
  }

  render() {
    this.shadowRoot.innerHTML = "<style>:host{display:block}label,ha-selector{display:block;margin-bottom:16px}input{display:block;width:100%;padding:10px;box-sizing:border-box;font:inherit}</style>";
    for (const [key, label, fallback] of [["name", "Name", "Water Purifier"], ["entity_prefix", "Entity Prefix", waterPurifierDefaultPrefix]]) {
      const field = document.createElement("label");
      field.textContent = label;
      const input = document.createElement("input");
      input.value = this.config[key] ?? fallback;
      input.onchange = () => this.change(key, input.value);
      field.append(input);
      this.shadowRoot.append(field);
    }
    const prefix = this.config.entity_prefix || waterPurifierDefaultPrefix;
    for (const [list, domain] of [
      [waterPurifierControls, "switch"],
      [waterPurifierSelects, "select"],
      [[["status", "Status", "status_p_2_3"], ["fault", "Fault", "fault_p_2_1"], ...waterPurifierMetrics, ...filterSensors], "sensor"],
    ]) {
      for (const [key, label, slug] of list) {
        const selector = document.createElement("ha-selector");
        selector.hass = this._hass;
        selector.selector = { entity: { domain: [domain] } };
        selector.label = label;
        selector.value = this.config[`${key}_entity`] ?? `${domain}.${prefix}_${slug}`;
        selector.addEventListener("value-changed", (event) => {
          event.stopPropagation();
          this.change(`${key}_entity`, event.detail.value);
        });
        this.shadowRoot.append(selector);
      }
    }
  }
}

if (!customElements.get("water-purifier-card-editor")) customElements.define("water-purifier-card-editor", WaterPurifierEditor);
