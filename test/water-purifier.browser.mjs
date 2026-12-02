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
      const entryLines = await page.locator('water-purifier-card').evaluate(card => {
        const root = card.shadowRoot;
        const status = root.querySelector('.entry .status').getBoundingClientRect();
        const tds = root.querySelector('.entry .summary').getBoundingClientRect();
        return { statusTop: status.top, tdsTop: tds.top, height: root.querySelector('.entry').getBoundingClientRect().height };
      });
      assert.ok(Math.abs(entryLines.statusTop - entryLines.tdsTop) < 1, 'status and TDS must share the second line');
      assert.equal(entryLines.height, 66);
      await page.locator("water-purifier-card").screenshot({ path: `test-results/water-purifier-tile-${width}-${dark}.png` });
      await page.locator("water-purifier-card .entry").click();
      const dialog = page.locator("water-purifier-card dialog");
      assert.equal(await dialog.evaluate(n => n.open), true);
      assert.equal(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth), true);
      const columns = await page.locator('water-purifier-card').evaluate(card => {
        const root = card.shadowRoot;
        const edges = selector => [...root.querySelectorAll(selector)].map(n => {
          const r = n.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
        });
        return {
          readings: edges('.metrics .value'), metrics: edges('.metrics .metric'),
          filters: edges('.filters'), days: edges('.filter .days'),
        };
      });
      assert.equal(columns.metrics.length, 3);
      assert.ok(Math.max(...columns.metrics.map(r => r.width)) - Math.min(...columns.metrics.map(r => r.width)) < 1);
      assert.ok(Math.max(...columns.readings.map(r => r.top)) - Math.min(...columns.readings.map(r => r.top)) < 1);
      assert.ok(columns.filters[0].top > Math.max(...columns.metrics.map(r => r.bottom)));
      assert.ok(Math.max(...columns.days.map(r => r.right)) - Math.min(...columns.days.map(r => r.right)) < 1);
      assert.equal(await page.locator('water-purifier-card .metrics .metric').evaluateAll(nodes =>
        nodes.every(n => n.scrollWidth <= n.clientWidth)), true);
      assert.equal(await page.locator('water-purifier-card .metrics .unit').evaluateAll(nodes =>
        nodes.every(n => getComputedStyle(n).whiteSpace === 'nowrap')), true,
        'units must never wrap under the HA theme font');
      await page.screenshot({ path: `test-results/water-purifier-dialog-${width}-${dark}.png` });
      const normalColor = await page.locator('water-purifier-card [data-filter="ro200g"] .filter-life').evaluate(n => getComputedStyle(n).color);
      const waterColor = await page.locator('water-purifier-card .metrics .value').first().evaluate(n => getComputedStyle(n).color);
      const idleIconColor = await page.locator('water-purifier-card .shield').first().evaluate(n => getComputedStyle(n).color);
      for (const [state, active] of [['制水中', true], ['unavailable', false], ['待机中', false]]) {
        await page.evaluate(state => {
          window.hass.states['sensor.yunmi_cn_974468984_lx21_status_p_2_3'].state = state;
          document.querySelector('water-purifier-card').hass = window.hass;
        }, state);
        assert.equal(await page.locator('water-purifier-card .shield').evaluateAll(nodes =>
          nodes.every(n => n.classList.contains('active'))), active);
        const color = await page.locator('water-purifier-card .shield').first().evaluate(n => getComputedStyle(n).color);
        assert.equal(color !== idleIconColor, active);
      }
      for (const [value, low] of [['10', false], ['9', true], ['100', false]]) {
        await page.evaluate(value => {
          window.hass.states['sensor.yunmi_cn_974468984_lx21_filter_life_level_p_3_1'].state = value;
          document.querySelector('water-purifier-card').hass = window.hass;
        }, value);
        const color = await page.locator('water-purifier-card [data-filter="ro200g"] .filter-life').evaluate(n => getComputedStyle(n).color);
        assert.equal(color !== normalColor, low);
        assert.equal(await page.locator('water-purifier-card .metrics .value').first().evaluate(n => getComputedStyle(n).color), waterColor);
        if (low) await page.screenshot({ path: `test-results/water-purifier-low-filter-${width}-${dark}.png` });
      }
      await page.evaluate(() => {
        window.hass.states['sensor.yunmi_cn_974468984_lx21_tds_in_p_4_1'].state = 'unavailable';
        document.querySelector('water-purifier-card').hass = window.hass;
      });
      assert.equal(await page.locator('water-purifier-card .metrics .metric').evaluateAll(nodes =>
        nodes.every(n => n.scrollWidth <= n.clientWidth)), true);
      await page.evaluate(() => {
        window.hass.states['sensor.yunmi_cn_974468984_lx21_tds_in_p_4_1'].state = '201';
        document.querySelector('water-purifier-card').hass = window.hass;
      });
      assert.deepEqual(await page.evaluate(() => window.calls), []);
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
