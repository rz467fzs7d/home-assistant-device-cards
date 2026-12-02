import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";

const prefix = "yunmi_cn_974468984_lx21";
const id = (domain, slug) => `${domain}.${prefix}_${slug}`;

function setup(config = {}) {
  const window = new Window(); window.eval(readFileSync("dist/home-assistant-device-cards.js", "utf8"));
  const card = window.document.createElement("water-purifier-card"); window.document.body.append(card);
  const calls = [];
  const hass = { states: {}, callService: async (...args) => calls.push(args) };
  const set = (entity, state, attributes = {}) => { hass.states[entity] = { state, attributes }; };
  for (const slug of ["holiday_mode_p_2_5", "do_not_disturb_p_5_12", "antifreeze_remind_p_5_13", "low_temp_rinse_p_5_14", "water_guard_p_17_1", "child_lock_p_18_1"]) set(id("switch", slug), "off");
  set(id("select", "rinse_mode_p_16_1"), "默认模式", { options: ["水质优先", "默认模式", "节水优先"] });
  set(id("select", "lock_mode_p_18_2"), "Above-temp", { options: ["Above-temp", "All-temp"] });
  set(id("select", "standby_p_20_1"), "60", { options: ["60", "180", "300"] });
  set(id("sensor", "status_p_2_3"), "待机中");
  set(id("sensor", "fault_p_2_1"), "0");
  set(id("sensor", "temperature_p_2_4"), "22", { unit_of_measurement: "°C" });
  set(id("sensor", "tds_in_p_4_1"), "201");
  set(id("sensor", "tds_out_p_4_2"), "20");
  for (const [siid, days] of [[3, 730], [9, 1825], [10, 730]]) {
    set(id("sensor", `filter_life_level_p_${siid}_1`), "100", { unit_of_measurement: "%" });
    set(id("sensor", `filter_left_time_p_${siid}_2`), String(days), { unit_of_measurement: "d" });
  }
  card.setConfig({ entity_prefix: prefix, ...config }); card.hass = hass;
  return { window, card, hass, calls, set };
}

test("registers and summarises status, TDS and lowest filter", () => {
  const { window, card, calls } = setup();
  assert.ok(window.customCards.some(c => c.type === "water-purifier-card"));
  assert.equal(card.getCardSize(), 1);
  assert.equal(card.shadowRoot.querySelector(".status").textContent, "Standby");
  assert.equal(card.shadowRoot.querySelector(".summary").textContent, "TDS 201 → 20");
  assert.equal(card.shadowRoot.querySelector('.entry .status').parentElement,
    card.shadowRoot.querySelector('.entry-detail'));
  assert.equal(card.shadowRoot.querySelector('.entry .summary').parentElement,
    card.shadowRoot.querySelector('.entry-detail'));
  assert.equal(card.shadowRoot.querySelectorAll('input[role="switch"]').length, 6);
  assert.equal(card.shadowRoot.querySelectorAll(".filter").length, 3);
  assert.equal(card.shadowRoot.querySelectorAll(".filter .bar").length, 0);
  assert.match(card.shadowRoot.querySelector('[data-filter="ro200g"]').textContent, /100% · 730 d/);
  assert.equal(calls.length, 0);
});

test("switch and select send the expected service calls", async () => {
  const { card, calls } = setup();
  await card.toggle("child_lock", true);
  await card.choose("rinse_mode", "节水优先");
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ["switch", "turn_on", { entity_id: id("switch", "child_lock_p_18_1") }],
    ["select", "select_option", { entity_id: id("select", "rinse_mode_p_16_1"), option: "节水优先" }],
  ]);
});

test("keeps switches and usage behind closed disclosures", () => {
  const { card, calls } = setup();
  const root = card.shadowRoot;
  const settings = root.querySelector('details.settings');
  const usage = root.querySelector('details.usage');
  assert.ok(settings, "settings need a disclosure instead of exposed switches");
  assert.ok(usage, "usage needs a disclosure instead of a long readings list");
  assert.equal(settings.open, false);
  assert.equal(usage.open, false);
  assert.equal(settings.querySelectorAll('input[role="switch"]').length, 6);
  assert.equal(settings.querySelectorAll('select').length, 3);
  assert.deepEqual([...root.querySelectorAll('.metrics [data-metric]')].map(row => row.dataset.metric),
    ['tds_out', 'tds_in', 'temperature']);
  assert.equal(usage.querySelectorAll('[data-metric]').length, 6);
  assert.equal(calls.length, 0);
});

test("puts primary water readings before neutral consumables", () => {
  const { card, calls } = setup();
  const root = card.shadowRoot;
  assert.ok(root.querySelector('.metrics').compareDocumentPosition(root.querySelector('.filters')) & 4);
  assert.deepEqual([...root.querySelectorAll('.metrics .metric-label')].map(n => n.textContent),
    ['Purified TDS', 'Tap TDS', 'Temperature']);
  assert.equal(root.querySelector('.detail-status').textContent, 'Standby');
  assert.equal(root.querySelectorAll('.filter.low').length, 0);
  assert.equal(calls.length, 0);
});

test("icon color reflects purifying rather than availability", () => {
  const { card, hass, set, calls } = setup();
  for (const [state, active] of [['待机中', false], ['制水中', true], ['Purifying', true],
    ['unavailable', false], ['unknown', false], ['unrecognized', false]]) {
    set(id('sensor', 'status_p_2_3'), state);
    card.hass = hass;
    for (const icon of card.shadowRoot.querySelectorAll('.shield')) {
      assert.equal(icon.classList.contains('active'), active, state);
      assert.equal(icon.classList.contains('fault'), false, state);
    }
  }
  set(id('sensor', 'status_p_2_3'), '制水中');
  set(id('sensor', 'fault_p_2_1'), '3');
  card.hass = hass;
  for (const icon of card.shadowRoot.querySelectorAll('.shield')) {
    assert.equal(icon.classList.contains('active'), false);
    assert.equal(icon.classList.contains('fault'), true);
  }
  assert.equal(calls.length, 0);
});

test("warns only below ten percent and clears stale filter warnings", () => {
  const { card, hass, set } = setup();
  const root = card.shadowRoot;
  for (const [value, warning] of [['9.99', true], ['10', false], ['0', true], ['100', false], ['unavailable', false]]) {
    set(id('sensor', 'filter_life_level_p_3_1'), value, { unit_of_measurement: '%' });
    card.hass = hass;
    assert.equal(root.querySelector('[data-filter="ro200g"]').classList.contains('low'), warning, value);
    assert.equal(Boolean(root.querySelector('.filter-warning')), warning, value);
  }
});

test("shows English option labels but keeps raw option values", () => {
  const { card } = setup();
  const labels = [...card.shadowRoot.querySelectorAll('[data-select="rinse_mode"] option')].map(o => [o.value, o.textContent]);
  assert.deepEqual(labels, [["水质优先", "Quality First"], ["默认模式", "Default"], ["节水优先", "Water Saving"]]);
});

test("fault, low filter and unavailable states are visible", () => {
  const { card, hass, set } = setup();
  set(id("sensor", "fault_p_2_1"), "3");
  set(id("sensor", "filter_life_level_p_3_1"), "8", { unit_of_measurement: "%" });
  set(id("sensor", "tds_in_p_4_1"), "unavailable");
  card.hass = hass;
  assert.match(card.shadowRoot.querySelector(".status").textContent, /Fault 3/);
  assert.equal(card.shadowRoot.querySelector(".shield").classList.contains("fault"), true);
  assert.equal(card.shadowRoot.querySelector('[data-filter="ro200g"]').classList.contains("low"), true);
  assert.match(card.shadowRoot.querySelector(".summary").textContent, /Filter 8%/);
  assert.doesNotMatch(card.shadowRoot.querySelector(".summary").textContent, /TDS/);
  set(id("switch", "child_lock_p_18_1"), "unavailable"); card.hass = hass;
  assert.equal(card.shadowRoot.querySelector('[data-control="child_lock"]').disabled, true);
});

test("rejects an entity override from the wrong domain", () => {
  const { card } = setup();
  assert.throws(() => card.setConfig({ entity_prefix: prefix, child_lock_entity: "sensor.x" }));
});
