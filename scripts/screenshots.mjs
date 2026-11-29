import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";

// Render the real cards with synthetic entities, never a household dashboard.
const names = ["close", "power", "lightbulb", "speaker-multiple", "speaker",
  "skip-previous", "skip-next", "play", "pause", "volume-off", "volume-high",
  "information-outline", "television", "water-check"];
const icons = Object.fromEntries(await Promise.all(names.map(async name => {
  const response = await fetch(`https://cdn.jsdelivr.net/npm/@mdi/svg@7.4.47/svg/${name}.svg`);
  if (!response.ok) throw new Error(`Cannot load MDI icon ${name}: ${response.status}`);
  return [`mdi:${name}`, await response.text()];
})));
await mkdir("docs/images", { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 920, height: 600 }, deviceScaleFactor: 2 });
  await page.setContent(`<style>
    body{margin:0;background:#f7f8fa;font-family:Arial,sans-serif;color:#222;
    --primary-color:#168db3;--primary-text-color:#222;--secondary-text-color:#777;
    --state-media_player-active-color:#168db3;--state-switch-active-color:#e6ac00;
    --card-background-color:#fff;--ha-card-background:#fff;--secondary-background-color:#f0f1f2}
    main{padding:24px;display:grid;grid-template-columns:1fr 1fr;gap:16px}
    h2{font-size:14px;font-weight:500;margin:0 0 10px}section{min-width:0}
  </style><main></main>`);
  await page.evaluate(icons => {
    customElements.define("ha-icon", class extends HTMLElement {
      static get observedAttributes() { return ["icon"]; }
      connectedCallback() { this.render(); }
      attributeChangedCallback() { this.render(); }
      render() {
        if (!this.shadowRoot) this.attachShadow({ mode: "open" });
        this.shadowRoot.innerHTML = `<style>:host{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}svg{width:100%;height:100%;fill:currentColor}</style>${icons[this.getAttribute("icon")] || ""}`;
      }
    });
  }, icons);
  await page.addScriptTag({ content: await readFile("dist/home-assistant-device-cards.js", "utf8"), type: "module" });
  await page.evaluate(() => {
    const states = {
      "media_player.stereo": { state: "playing", attributes: { media_title: "Evening Session", media_artist: "Demo Artist", volume_level: .3, supported_features: 16445 } },
      "media_player.mini": { state: "paused", attributes: { volume_level: .2, supported_features: 16445 } },
      "media_player.theater": { state: "playing", attributes: { media_title: "Movie Night", volume_level: .35, supported_features: 16445 } },
      "media_player.sonos": { state: "idle", attributes: { volume_level: .18, supported_features: 16445 } },
      "media_player.left": { state: "playing", attributes: {} },
      "media_player.right": { state: "playing", attributes: {} },
      "media_player.mini_left": { state: "paused", attributes: {} },
      "media_player.mini_right": { state: "paused", attributes: {} },
      "media_player.tv": { state: "on", attributes: {} },
    };
    const wp = "demo_purifier";
    for (const slug of ["holiday_mode_p_2_5", "do_not_disturb_p_5_12", "antifreeze_remind_p_5_13", "low_temp_rinse_p_5_14", "water_guard_p_17_1", "child_lock_p_18_1"]) states[`switch.${wp}_${slug}`] = { state: slug.startsWith("water_guard") ? "on" : "off", attributes: {} };
    states[`select.${wp}_rinse_mode_p_16_1`] = { state: "Default", attributes: { options: ["Water quality", "Default", "Water saving"] } };
    states[`select.${wp}_lock_mode_p_18_2`] = { state: "Above-temp", attributes: { options: ["Above-temp", "All-temp"] } };
    states[`select.${wp}_standby_p_20_1`] = { state: "60", attributes: { options: ["60", "180", "300"] } };
    states[`sensor.${wp}_status_p_2_3`] = { state: "Standby", attributes: {} };
    states[`sensor.${wp}_fault_p_2_1`] = { state: "0", attributes: {} };
    states[`sensor.${wp}_temperature_p_2_4`] = { state: "22", attributes: { unit_of_measurement: "°C" } };
    states[`sensor.${wp}_tds_in_p_4_1`] = { state: "201", attributes: { unit_of_measurement: "ppm" } };
    states[`sensor.${wp}_tds_out_p_4_2`] = { state: "20", attributes: { unit_of_measurement: "ppm" } };
    states[`sensor.${wp}_use_time_p_5_3`] = { state: "16", attributes: { unit_of_measurement: "s" } };
    states[`sensor.${wp}_flow_out_p_5_4`] = { state: "548", attributes: {} };
    states[`sensor.${wp}_flow_in_p_5_5`] = { state: "662", attributes: {} };
    states[`sensor.${wp}_cumu_flow_out_p_5_8`] = { state: "13120", attributes: {} };
    states[`sensor.${wp}_cumu_flow_in_p_5_9`] = { state: "23302", attributes: {} };
    states[`sensor.${wp}_cumu_time_p_5_10`] = { state: "551", attributes: { unit_of_measurement: "s" } };
    for (const [siid, life, days] of [[3, 82, 540], [9, 64, 1170], [10, 21, 150]]) {
      states[`sensor.${wp}_filter_life_level_p_${siid}_1`] = { state: String(life), attributes: { unit_of_measurement: "%" } };
      states[`sensor.${wp}_filter_left_time_p_${siid}_2`] = { state: String(days), attributes: { unit_of_measurement: "d" } };
    }
    const labels = ["Monitor", "Desk Lamp", "Charger", "Speaker", "Printer", "Spare"];
    const entities = labels.map((name, i) => {
      const entity = `${i === 1 ? "light" : "switch"}.demo_${i}`;
      states[entity] = { state: i < 4 ? "on" : "off", attributes: {} };
      return { entity, name };
    });
    const examples = [
      ["Power Strip", { type: "power-strip-card", name: "Desk Power", icon_variant: "cn-six-usb", entities }],
      ["Inline Power Strip", { type: "power-strip-card", name: "Utility Power", icon_variant: "cn-five-cord-right", entities: entities.slice(0, 5) }],
      ["HomePod Stereo", { type: "homepod-stereo-card", name: "HomePod Stereo", entity: "media_player.stereo", speakers: ["media_player.left", "media_player.right"], model: "homepod" }],
      ["HomePod Mini Stereo", { type: "homepod-stereo-card", name: "HomePod Mini", entity: "media_player.mini", speakers: ["media_player.mini_left", "media_player.mini_right"], model: "mini" }],
      ["Apple Theater", { type: "apple-theater-card", name: "Apple Theater", entity: "media_player.theater", television: "media_player.tv", speakers: ["media_player.left", "media_player.right"], model: "homepod" }],
      ["General Speaker Stereo", { type: "general-speaker-stereo-card", name: "Speaker Stereo", entity: "media_player.sonos" }],
      ["Water Purifier", { type: "water-purifier-card", name: "Water Purifier", entity_prefix: wp }],
    ];
    for (const [label, config] of examples) {
      const section = document.createElement("section");
      const heading = document.createElement("h2"); heading.textContent = label;
      const card = document.createElement(config.type);
      card.setConfig(config);
      card.hass = { states, callService: async () => {} };
      section.append(heading, card); document.querySelector("main").append(section);
    }
  });
  await page.locator("main").screenshot({ path: "docs/images/cards-overview.png" });
  await page.setViewportSize({ width: 920, height: 1000 });
  for (const [type, filename] of [
    ["power-strip-card", "power-strip-controls"],
    ["homepod-stereo-card", "homepod-stereo-controls"],
    ["apple-theater-card", "apple-theater-controls"],
    ["water-purifier-card", "water-purifier-controls"],
  ]) {
    const card = page.locator(type).first();
    await card.locator(".entry").click();
    await card.locator("dialog").screenshot({ path: `docs/images/${filename}.png` });
    await page.keyboard.press("Escape");
  }
  console.log("Saved demo screenshots to docs/images/");
} finally {
  await browser.close();
}
