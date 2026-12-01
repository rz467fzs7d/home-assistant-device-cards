import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome", headless: true });
await mkdir("test-results", { recursive: true });
try {
  for (const width of [320, 390, 1280]) {
    for (const dark of [false, true]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
      const errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.setContent(`<style>body{margin:16px;font-family:Arial;background:${dark ? "#151515" : "#fafafa"};--primary-text-color:${dark ? "#eee" : "#222"};--secondary-text-color:${dark ? "#aaa" : "#777"};--card-background-color:${dark ? "#222" : "#fff"};--divider-color:${dark ? "#444" : "#ddd"};--secondary-background-color:${dark ? "#444" : "#eee"};--primary-color:#168db3}main{max-width:440px}</style><main></main>`);
      await page.addScriptTag({ content: await readFile("dist/home-assistant-device-cards.js", "utf8"), type: "module" });
      await page.evaluate(() => {
        window.calls = [];
        const p = "yunmi_cn_974468984_lx21", states = {};
        const set = (e, state, attributes = {}) => { states[e] = { state, attributes }; };
        for (const s of ["holiday_mode_p_2_5", "do_not_disturb_p_5_12", "antifreeze_remind_p_5_13", "low_temp_rinse_p_5_14", "water_guard_p_17_1", "child_lock_p_18_1"]) set(`switch.${p}_${s}`, "off");
        set(`select.${p}_rinse_mode_p_16_1`, "默认模式", { options: ["水质优先", "默认模式", "节水优先"] });
        set(`select.${p}_lock_mode_p_18_2`, "Above-temp", { options: ["Above-temp", "All-temp"] });
        set(`select.${p}_standby_p_20_1`, "60", { options: ["60", "180", "300"] });
        set(`sensor.${p}_status_p_2_3`, "待机中"); set(`sensor.${p}_fault_p_2_1`, "0");
        set(`sensor.${p}_temperature_p_2_4`, "22", { unit_of_measurement: "°C" });
        set(`sensor.${p}_tds_in_p_4_1`, "201"); set(`sensor.${p}_tds_out_p_4_2`, "20");
        for (const [siid, d] of [[3, 730], [9, 1825], [10, 730]]) { set(`sensor.${p}_filter_life_level_p_${siid}_1`, "100", { unit_of_measurement: "%" }); set(`sensor.${p}_filter_left_time_p_${siid}_2`, String(d), { unit_of_measurement: "d" }); }
        const card = document.createElement("water-purifier-card"); card.setConfig({ entity_prefix: p });
        window.hass = { states, callService: async (...a) => { window.calls.push(a); } }; card.hass = window.hass;
        document.querySelector("main").append(card);
      });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.locator("water-purifier-card").screenshot({ path: `test-results/water-purifier-tile-${width}-${dark}.png` });
      await page.locator("water-purifier-card .entry").click();
      const dialog = page.locator("water-purifier-card dialog");
      assert.equal(await dialog.evaluate(n => n.open), true);
      assert.equal(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth), true);
      const columns = await page.locator('water-purifier-card').evaluate(card => {
        const root = card.shadowRoot;
        const edges = selector => [...root.querySelectorAll(selector)].map(n => {
          const r = n.getBoundingClientRect();
          return { left: r.left, right: r.right };
        });
        return {
          readings: edges('.metrics .value'), units: edges('.metrics .unit'),
          filters: edges('.filter .value'), days: edges('.filter .days'),
        };
      });
      for (const key of ['readings', 'filters', 'days']) {
        assert.ok(Math.max(...columns[key].map(r => r.right)) - Math.min(...columns[key].map(r => r.right)) < 1,
          `${key} values must share a right-aligned column`);
      }
      assert.ok(Math.max(...columns.units.map(r => r.left)) - Math.min(...columns.units.map(r => r.left)) < 1,
        'reading units must share a fixed column');
      assert.equal(await page.locator('water-purifier-card .metrics .unit').evaluateAll(nodes =>
        nodes.every(n => getComputedStyle(n).whiteSpace === 'nowrap')), true,
        'units must never wrap under the HA theme font');
      await page.screenshot({ path: `test-results/water-purifier-dialog-${width}-${dark}.png` });
      const settings = page.locator('water-purifier-card details.settings');
      const usage = page.locator('water-purifier-card details.usage');
      assert.equal(await settings.evaluate(n => n.open), false);
      assert.equal(await usage.evaluate(n => n.open), false);
      assert.equal(await page.locator('water-purifier-card [data-control="child_lock"]').isVisible(), false);
      await settings.locator('summary').click();
      assert.equal(await page.locator('water-purifier-card [data-control="child_lock"]').isVisible(), true);
      await usage.locator('summary').click();
      assert.equal(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth), true);
      await page.screenshot({ path: `test-results/water-purifier-expanded-${width}-${dark}.png` });
      if (width === 390 && !dark) {
        await page.locator('water-purifier-card [data-control="child_lock"]').click();
        assert.deepEqual(await page.evaluate(() => window.calls), [["switch", "turn_on", { entity_id: "switch.yunmi_cn_974468984_lx21_child_lock_p_18_1" }]]);
      }
      await page.keyboard.press("Escape");
      assert.equal(await dialog.evaluate(n => n.open), false);
      assert.deepEqual(errors, []);
      await page.close();
    }
  }
} finally { await browser.close(); }
