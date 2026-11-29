# Device Cards Guide

[Back to supported devices](../README.md#supported-devices-and-services)

Compact, device-focused dashboard cards for Home Assistant.
One frontend library, independently configurable cards, no backend integration.

![Power strip, stereo and home theater card overview](images/cards-overview.png)

Screenshots use synthetic demo entities and states.

## Cards

### Petkit Litter Box

`custom:petkit-litter-card` opens compact litter-box controls and a daily pet
list from the same single-row tile as the other appliances. It uses the
existing Petkit integration's real sensors, switches and action buttons.
The tile defaults to a full section row (12 columns), with a bare monochrome
outline icon and the same height, spacing and title typography as Plant Monitor.

![Petkit litter box controls with synthetic pet statistics](images/petkit-litter-controls.png)

```yaml
type: custom:petkit-litter-card
name: PURA MAX 2
entity: sensor.pura_max_2_device_status
stats_entity: sensor.pura_max_2_today_visits
calendar_entity: calendar.petkit_history
pet_icons:
  "PET_ID_1": hadc:cat-tabby
  "PET_ID_2": hadc:cat-calico
```

For daily per-pet counts, install the optional read-only
[Petkit Litter Statistics](https://github.com/rz467fzs7d/home-assistant-petkit-stats)
companion through HACS and select the existing litter box. It reuses Petkit's
coordinator without another account, cloud polling or a third-party patch.
Every pet is listed, including zero-count pets, plus a separate Unidentified
row. The breakdown must reconcile with the total and match today's date in
the source timezone. Missing/stale/inconsistent data shows a dash, not zero.
The card never requests raw diagnostics, account data or device secrets.

The optional `calendar_entity` enables a date-selectable History view. It reads
standard Home Assistant calendar events; it never calls a Petkit cloud API.
Native HA automations can archive observations to a Local Calendar, independently
of Recorder retention, without changing the Petkit integration. Event descriptions
use a versioned allowlisted JSON record: `v: 1`, stable `id`, Unix `ts`, `kind`
(`visit`, `cleaning`, `emptying`, `leveling`), `raw_pet_id`, effective `pet_id`,
`pet_name`, `raw_weight_kg`, valid `weight_kg`, `duration_seconds`, `correction`,
`result`, and numeric `observed_at`. Revisions with the same ID are deduplicated.
Malformed entries and entries outside the selected source-timezone date are ignored.

An observation marked `correction: combined_weight` retains its measured combined
weight but excludes it from daily weight ranges. The per-pet overview is recomputed
only when all today's visits are present and reconcile with either the source's raw
or corrected pet counts. This avoids double correction after a cloud-side manual
reassignment. Partial archives do not fabricate or silently change source totals.
Calendar lookup errors are visible, and changing dates cannot display an older
request's response under the new date. Without `calendar_entity`, behavior is unchanged.

Two original 24x24 monochrome cat icons are registered through HA's native custom
icon API: `hadc:cat-tabby` (bold M-shaped forehead and cheek stripes) and `hadc:cat-calico`
(asymmetric face patch). They inherit the theme color and use no image downloads,
background discs, extra integration or external icon plugin. The optional
`pet_icons` mapping binds each icon to a real pet ID, shared by the pet table and
visit timeline. Unidentified visits retain a neutral question-mark icon. Icons
can be selected per pet in the visual editor's Pet icons section.

The optional Weight view uses HA's native statistics graph and existing valid
weight sensors, with 7/30/90-day ranges. Bind sensors by pet ID in the editor's
Pet weights section, or configure these maps:

```yaml
pet_weight_entities:
  "PET_ID_1": sensor.first_pet_valid_weight
  "PET_ID_2": sensor.second_pet_valid_weight
pet_raw_weight_entities:
  "PET_ID_1": sensor.first_pet_last_weight_measurement
  "PET_ID_2": sensor.second_pet_last_weight_measurement
pet_weight_time_entities:
  "PET_ID_1": sensor.first_pet_last_use_date
  "PET_ID_2": sensor.second_pet_last_use_date
```

Use native Template sensors with `device_class: weight`, `state_class: measurement`
and `unit_of_measurement: kg`. Return only actual valid measurements; combined or
out-of-band readings should return `none`, never a guessed baseline. Raw sensors
remain intact. The latest row uses Petkit's actual local measurement timestamp,
not HA's helper creation/update time. Excluded numeric readings show Needs review.
Hourly/daily graph means are HA statistics of the latest valid sensor state, not
per-visit averages. Filtered statistics begin when the helpers are created; the
card does not fabricate past measurements or alter Recorder retention. Individual
raw observations remain available in History. Reading graphs sends no commands.

The operation menu keeps three fixed positions: Clean, Empty litter and Level
litter. The reported active operation changes to Pause in its own position,
and operation-specific paused states change to Continue. A paused state without
an operation name uses a shared Continue control over the same menu area;
the card does not guess which operation is paused. Updates never send commands.
Reported safety pauses keep Continue disabled until the safety condition clears.
The integration currently reports leveling without its pause phase, so the card
does not invent a leveling-paused state.

Clean, Empty litter, Level litter, Pause and Continue send a single native
request on click, without a second confirmation step. Starting motor actions requires online/idle state, explicit
unoccupied state and a clear fault sensor. Missing/unavailable actions are
disabled. HA buttons whose state is `unknown` (never pressed) remain valid
actions when the other guards pass. These frontend checks are not physical
safety interlocks; Petkit's own safeguards must remain enabled.
Service acknowledgement is **Request sent**, not a claim that a cycle ran.
Subsequent reported operating-state changes are tracked separately; errors,
service timeouts and missing readback are explicit. No automatic retries.

Automatic cleaning, Child lock and Do not disturb use actual switch readback.
Opening the card never sends device commands; an optional calendar is read-only. Conventional Petkit entity IDs are
derived from the configured `*_device_status` entity; every binding can also
be set independently in the visual editor when entity IDs have been renamed.
Do not load another frontend implementation registering `petkit-litter-card`
alongside this one. All browser control tests use synthetic services only.

### Toilet Seat

`custom:toilet-seat-card` wraps a real power switch in a compact device tile
with a monochrome seat silhouette. Open its compact dialog for a single Power
row with live state and a switch, plus native entity history at the bottom right.
Unknown stays Unknown until HA reports a state; unknown, unavailable and missing
entities disable the switch instead of presenting a guessed power state. Pending requests block
duplicates, errors are visible, and requests time out after 15 seconds.
No temperature, lid, occupancy or heating capabilities are inferred.

<img src="images/toilet-seat-controls.png" alt="Toilet seat power controls with synthetic demo state" width="340">

```yaml
type: custom:toilet-seat-card
name: Toilet Seat
entity: switch.toilet_seat
```

The visual editor accepts a switch entity and an optional display name.

### Plant Monitor

`custom:plant-monitor-card` uses the same half-width, single-row tile size as
Washer and Power Strip, with a twin-probe silhouette and four right-aligned readings
grouped in a compact two-by-two layout. The group sits beside the title on wide tiles
and moves below it on narrow tiles without reducing the reading font size.
Click the tile for moisture, conductivity, illuminance and
temperature details; each reading opens its native entity history.
Missing readings show Unavailable; zero remains a valid reading. No services
are called and no plant-health or care recommendations are inferred.

**Wide tile**

![Plant Monitor with two columns of readings to the right of the title](images/plant-monitor-wide.png)

**Narrow tile**

![Plant Monitor with the same two columns of readings below the title](images/plant-monitor-narrow.png)

```yaml
type: custom:plant-monitor-card
name: Plant Monitor
moisture_entity: sensor.plant_soil_moisture
conductivity_entity: sensor.plant_soil_ec
illuminance_entity: sensor.plant_illuminance
temperature_entity: sensor.plant_temperature
```

Bind at least one sensor. Units come from each entity, and the visual editor
provides four independent sensor selectors. The layout adapts to the tile width
automatically; no custom styles are needed.

### Dishwasher

`custom:dishwasher-card` uses the same compact tile and dialog as the other
appliance cards, with a theme-aware outline drawing instead of a realistic image.
Midea AC LAN provides backend entities, not a bundled frontend card.

<img src="images/dishwasher-controls.png" alt="Dishwasher panel with a locally selected program and confirmed Start" width="350">
<img src="images/dishwasher-sink-controls.png" alt="Sink dishwasher outline variant" width="350">

```yaml
type: custom:dishwasher-card
name: Dishwasher
icon_variant: cabinet # cabinet or sink
state_entity: sensor.dishwasher_status
progress_entity: sensor.dishwasher_progress
mode_entity: sensor.dishwasher_mode
mode_select_entity: select.dishwasher_mode_select
```

For Midea E1, selecting a program through the integration starts washing.
The visual editor offers Cabinet and Sink designs; the tile icon, dialog header
and central outline switch together. This setting never changes device control.
The card deliberately keeps dropdown edits local: only explicit Start, followed
by confirmation, calls `select.select_option`. It waits for Running or Delay
readback. Power Off, unavailable program controls, unknown/error states and
the neutral program disable Start. No raw protocol commands are generated.
Only bind `mode_select_entity` when its native selection action starts a cycle.
Other integrations may bind optional `start_entity`/`stop_entity` buttons instead.
State is required; the remaining bindings are optional. Running stages are
hidden while off, and the last program is not presented as an active cycle.
No door state, remaining time or missing controls are fabricated. Optional
`remaining_entity`, `fault_entity` and `finished_entity` use real entities only.
Start and Stop remain visible on the left of one control row, with Program on
the right. The real household dishwasher has no exposed Stop action, so its
Stop button is disabled and explains that limitation in its tooltip.
Browser checks use synthetic entities and never start a real wash.

The dialog includes a **Debug** snapshot, collapsed each time it opens: exact entity IDs,
raw states, attributes, HA change/update/report timestamps, start blockers,
locally selected versus reported program, and up to 30 state transitions observed
by this card. The last command records service acknowledgment separately from
the operation's Running/Delay confirmation, including service failures and
confirmation timeouts. These are current-card-session diagnostics, not backend
logs, device packet timestamps or persistent history. Missing fault entities do
not prove that the device has no faults. E1's raw `cancel` status remains unchanged
in diagnostics; the main display calls it **Stopped**, not Idle or a new error.

### Air Fryer And Pressure Cooker

`custom:air-fryer-card` and `custom:pressure-cooker-card` open a compact control
panel from a single status tile. Original solid SVG silhouettes share the
Washer tile's bare icon styling, sizing and theme colors, without circular backgrounds or shadows.
Existing Xiaomi Home entities remain the backend.

<img src="images/kitchen-icons.png" alt="Kitchen appliance tiles with bare silhouettes and no icon backgrounds" width="440">

<img src="images/air-fryer-controls.png" alt="Air fryer controls with temperature and duration" width="350">
<img src="images/pressure-cooker-controls.png" alt="Pressure cooker controls with program and lid status" width="350">

```yaml
type: custom:air-fryer-card
name: Air Fryer
state_entity: sensor.fryer_status
start_entity: notify.fryer_start
stop_entity: button.fryer_cancel
pause_entity: button.fryer_pause
resume_entity: button.fryer_resume
target_temperature_entity: number.fryer_temperature
target_time_entity: number.fryer_duration
remaining_entity: sensor.fryer_remaining
fault_entity: sensor.fryer_fault
finished_entity: event.fryer_finished
```

For `careli.fryer.maf01`, bind Start to the custom `notify.*start_cook_a_3_1`
action, not the standard start button. Its `action params` must match
`[recipe-id, recipe-name, work-time, work-temp, appoint-time, food-quanty, preheat-switch]`.
Start submits `["M1","manual",duration,temperature,0,1,0]` in one
`notify.send_message` call and waits for `Cooking`. Invalid or unavailable
temperature/duration values disable Start. Other fryers can still bind a button.
Editing settings does not start cooking; Start retains its safety confirmation.

```yaml
type: custom:pressure-cooker-card
name: Cooker
state_entity: sensor.cooker_status
start_entity: notify.cooker_start
stop_entity: button.cooker_cancel
remaining_entity: sensor.cooker_remaining
fault_entity: sensor.cooker_fault
temperature_entity: sensor.cooker_temperature
cover_entity: sensor.cooker_lid
stage_entity: sensor.cooker_stage
taste_entity: sensor.cooker_texture
error_entity: sensor.cooker_error
finished_entity: event.cooker_finished
modes:
  - label: Fine Cook
    value: 1
  - label: Soup
    value: 6
```

Program values are device-specific: these examples match `chunmi.pre_cooker.mini1`.
The cooker action uses Xiaomi Home's targeted `notify.send_message` action,
with an integer JSON array such as `[6]`; it is not an email notification.
Use only values verified against your model's MIoT specification. The card does
not install or replace an integration. All bindings except status are optional;
unbound controls are hidden. The visual editor exposes bindings and program JSON.
Temperature and duration use the number entity's bounds and step, with explicit
check buttons to apply edits. Start is blocked until pending edits are applied.
Start and Stop ask for confirmation; commands wait for actual state readback,
not just service acknowledgment. Timeout errors are visible. Closing cancels
waiting, not a command already sent. Cooking stages and remaining time are
hidden while idle. Lid values are shown verbatim, not inferred as safe or closed.
The mini1 value `无盖/有盖已锁好` does not distinguish a missing lid from a locked lid.
Never rely on the card as an appliance safety interlock. Browser tests use mock
services only; no physical cooking cycle is started by the test suite.

### Washer

`custom:washer-card` shows one compact status tile. Tap it to open Start and Stop,
Delay and estimated finish. Both buttons stay visible: Start is disabled while
running, Stop is disabled while idle, and both are disabled during commands.
Colors and sizing follow the other device cards.
Start sends `wake_up` when sleeping, waits for a ready state and
Remote Start permission, then sends `start`. Commands are confirmed by live
state updates, with a 30-second timeout per stage and visible cloud errors.
Remote Start must be enabled on the appliance; the card cannot grant permission.
Closing the panel cancels any subsequent commands, not commands already sent.
Off and Finished require preparing the appliance before Start is enabled.
Scheduled waiting and rinse hold are distinct from active washing. A Start
command may be confirmed by Scheduled when a delay was configured.
Delay changes also wait for a value readback; acknowledgment alone is not success.
No physical outlet is switched, and no program-selection capability is implied.

```yaml
type: custom:washer-card
name: Washer
state_entity: sensor.laundry_washer_current_status
operation_entity: select.laundry_washer_operation
remote_start_entity: binary_sensor.laundry_washer_remote_start
finish_entity: sensor.laundry_washer_remaining_time
delay_entity: number.laundry_washer_delayed_end
delay_min: 3
scheduled_finish_entity: sensor.laundry_washer_delayed_end
total_time_entity: sensor.laundry_washer_total_time
cycles_entity: sensor.laundry_washer_cycles
notification_entity: event.laundry_washer_notification
error_entity: event.laundry_washer_error
```

The official LG ThinQ entity values are supported. `state_entity` and
`operation_entity` are required; the other bindings are optional. `delay_entity`
also accepts an existing `input_select`. A visual editor exposes these bindings.
`delay_min` optionally overrides a number entity's lower bound using the device's
actual profile. A current value outside the writable range (such as zero) is
shown as read-only and cannot be submitted. The example's 3-hour minimum is
device-specific. Cycle duration is hidden when off or finished; event history
is only shown with a valid event timestamp, never inferred from event metadata.
These events do not provide a live door or door-lock state.

<img src="images/washer-controls.png" alt="Washer panel showing live state, estimated finish, Start or Stop, and a delay selector" width="390">

### Power Strip

A single compact tile shows the strip icon and `4 On · 2 Off`.
Tap to open a two-column panel with independent outlet controls.

- Any number of existing `switch` and `light` entities.
- Per-outlet names, icons, ordering and optional action confirmation.
- Live on/off/unavailable counts; unavailable outlets cannot be operated.
- Individual service errors displayed in the panel.
- Visual editor with entity selection and reordering.
- Nine artwork options, including Chinese five-hole sockets, staggered layouts,
  decorative USB ports, and left/right power cords.
- No master switch, new entities, automation changes or external network calls.
- Theme-aware styling, keyboard-accessible modal and 32px strip icon.

<img src="images/power-strip-controls.png" alt="Power strip panel with six independently controlled outlets, including a lamp" width="360">

### Stereo and home theater

- `custom:homepod-stereo-card`: a HomePod or HomePod mini stereo pair.
- `custom:apple-theater-card`: an Apple TV with two or four already configured
  HomePods. Two speakers are Left and Right; four speakers are Front Left,
  Front Right, Rear Left and Rear Right.
- `custom:general-speaker-stereo-card`: a stereo player, such as a Sonos pair.
  Optional left/right entities provide individual status.

Each has a visual editor. The tile opens playback, volume and member status.
Unsupported controls are hidden; unknown volume is never presented as zero.
Commands go to **one player**, never blindly to all members.
By default this is the configured `entity`, with an optional `volume_entity`.
To follow other sources, set `playback_entities` to an ordered list of additional
controllable HA media players (for example a Music Assistant room and native HomePods).
The first playing/buffering source wins, with the primary checked first.
A paused source (or MA's idle state with retained media) is retained for resume;
otherwise the first resumable source is used,
falling back to the primary. Alternate sources use their own volume control;
`volume_entity` applies only to the primary. Internal player names are not displayed.
Controls remain limited by what the selected HA integration actually supports;
an activity status alone does not guarantee control over every external AirPlay source.
Member buttons open native HA details.

| HomePod Stereo | Apple Theater |
| --- | --- |
| <img src="images/homepod-stereo-controls.png" alt="HomePod stereo playback and independent left and right status" width="360"> | <img src="images/apple-theater-controls.png" alt="Apple theater playback, speaker status, Apple TV and physical television shortcuts" width="360"> |

The combined icon is active when a player or speaker is `playing` or `buffering`,
or the optional physical television is powered on.
Paused and idle audio players stay gray; availability alone does not imply playback.
Member icons in the dialog follow their own status independently.
Colors inherit HA's media-player active/inactive theme colors.
For integrations that miss AirPlay activity,
`speaker_state_entities` accepts an optional parallel list of activity entities
(for example HA's Music Assistant players). These affect display only, never
service targets. Native `playing` takes precedence; otherwise an available
activity entity supplies the status, with fallback to the native entity.

```yaml
type: custom:homepod-stereo-card
name: Bedroom Stereo
entity: media_player.bedroom_stereo
model: mini
speakers:
  - media_player.bedroom_left
  - media_player.bedroom_right
```

```yaml
type: custom:apple-theater-card
name: Home Theater
entity: media_player.theater_apple_tv
volume_entity: media_player.theater_audio
television: media_player.theater_tv
playback_entities:
  - media_player.music_assistant_theater
  - media_player.theater_audio
model: homepod
speakers:
  - media_player.front_left
  - media_player.front_right
  - media_player.rear_left
  - media_player.rear_right
```

```yaml
type: custom:general-speaker-stereo-card
name: Stereo
entity: media_player.stereo
```

`television` is an optional details shortcut, not another playback target.
The theater layout describes your existing system. It does not pair speakers,
enable surround sound, synchronize independent players, or claim HA can control
features it does not expose. Select the real playback coordinator yourself.
Community HomePod artwork is MIT-licensed, not Apple's proprietary icons.

## Install with HACS

[![Open repository in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=rz467fzs7d&repository=home-assistant-device-cards&category=plugin)

Add `https://github.com/rz467fzs7d/home-assistant-device-cards` as a custom
repository in HACS, category **Dashboard**, and download the release.
This repository is not yet included in the default HACS catalog.

Check that the dashboard resource is registered once as a JavaScript module:

```text
/hacsfiles/home-assistant-device-cards/home-assistant-device-cards.js
```

Refresh the browser. Add **Power Strip** through the dashboard card picker.
No Home Assistant restart is needed.

## Configuration

```yaml
type: custom:power-strip-card
name: Power Strip
icon_variant: cn-six-usb
entities:
  - entity: switch.desk_outlet
    name: Monitor
  - entity: light.desk_lamp
    name: Desk Lamp
    icon: mdi:lightbulb
  - entity: switch.appliance_outlet
    name: Appliance
    confirmation: Change appliance power?
```

`entities` also accepts bare entity IDs. `confirmation` accepts a message or
`true`. Names default to `Outlet 1`, `Outlet 2`, etc.
The icon is decorative: its socket count does not represent the actual count.
Actual counts and the controls reflect the configured entities.

Choose **Appearance** in the visual editor, or set `icon_variant`:

| Value | Artwork |
| --- | --- |
| `default` | Original power strip |
| `cn-six-usb` | Six staggered sockets with four decorative USB ports |
| `cn-six` | Six staggered sockets without USB |
| `cn-four-inline` / `cn-five-inline` | Four or five inline sockets |
| `cn-four-cord-left` / `cn-four-cord-right` | Four inline sockets with a left/right cord |
| `cn-five-cord-left` / `cn-five-cord-right` | Five inline sockets with a left/right cord |

All `cn-*` artwork uses Chinese five-hole socket markings. Changing appearance
does not change the number of controls or their entity bindings.

## Migrating the standalone card

Existing `custom:power-strip-card` configurations remain compatible.
Remove the old `power-strip-card.js` dashboard resource when adding this library,
then refresh all clients. Do not load both resources together.
The icon is embedded in the bundle; the old separately hosted SVG is no longer required.

## AdGuard Home

One compact device tile with protection status, blocked-query percentage and DNS
response time. Open it to manage Protection, Filtering, Safe Browsing, Safe
Search and Parental Control, alongside seven DNS statistics. Query logging is
an administrative setting and is not shown among the protection controls.
Opening the card never changes a setting. Controls use the existing Home
Assistant AdGuard switch entities; missing or unavailable controls are disabled.
Protection is the master switch, available directly on the tile and separately
above the four settings in the details. Turning it off pauses protection without
changing any individual setting; turning it on resumes the saved configuration.

![AdGuard Home controls](images/adguard-controls.png)

```yaml
type: custom:adguard-card
name: AdGuard Home
entity_prefix: adguard_home
```

The prefix maps to `switch.adguard_home_protection`,
`sensor.adguard_home_dns_queries` and the other standard AdGuard integration
entities. The visual editor supports individual bindings. In YAML, override any
binding with `<suffix>_entity`, for example `protection_entity: switch.my_dns` or
`average_processing_speed_entity: sensor.my_dns_latency`. Statistics retain the
integration's reporting period; they are not assumed to be daily counts.

## Water Purifier

`custom:water-purifier-card` controls a Xiaomi Home (Yunmi) water purifier.
The tile shows the working status and TDS readings. Tapping it opens a dialog
with filter life, the switches and selects (holiday mode, do-not-disturb,
antifreeze reminder, low-temperature rinse, water guard, child lock, rinse
mode, lock mode, standby time) and the live readings.

![Water Purifier controls](images/water-purifier-controls.png)

```yaml
type: custom:water-purifier-card
name: Water Purifier
entity_prefix: yunmi_cn_974468984_lx21
```

`entity_prefix` is the shared part of the entity ids, without the domain and
the trailing property name. Any single entity can be replaced with
`<key>_entity`, for example `child_lock_entity: switch.my_child_lock`. The
entity must belong to the expected domain.

## Development

```sh
npm ci
npm run build
npm test
```

Cards live under `src/cards/`; `src/index.js` registers the library.
Add shared utilities only when multiple cards actually need them.
The build emits one self-contained module, including the icon.

Regenerate the documentation screenshots after building:

```sh
node scripts/screenshots.mjs
```

This uses synthetic data and local Chrome (or `PW_CHANNEL=chromium`).
It downloads pinned MDI SVGs for the screenshot fixture only; the cards do not
make those network calls.

## Releases

Use semantic versions. Update `package.json` and lockfile for every release.
Push a matching `vX.Y.Z` tag; GitHub Actions builds, tests and publishes the
downloadable module. HACS updates use GitHub releases.

## License

MIT for code; CC0 for the selected Powerstrip artwork. See [NOTICE.md](../NOTICE.md).
