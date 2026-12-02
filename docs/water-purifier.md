# Water Purifier

The detail dialog leads with three unframed readings: purified TDS, tap TDS and
water temperature. Consumables sit below in a compact, neutral list with remaining
percentages and days, without progress bars. Only filter life strictly below 10%
is highlighted; exactly 10% stays neutral. Normal filters are omitted from the
tile summary, while a low filter gets a warning-colored summary fragment.
Settings and usage details start collapsed so occasional controls do not crowd
the daily readings. Unknown readings never become zero.

The icon is neutral while standing by, unavailable or unrecognized; only the
reported purifying state activates it. Faults take priority over active color.
Being online alone never activates the icon.

The tile stays two lines: name, then status followed by TDS on the same line.
Its detail view retains the separate primary readings and consumables list.

Expand **Settings** for the existing six switches and three mode selectors.
Expand **Usage details** for current and total water volumes and durations.
Collapsing either section does not change device state or entity bindings.
State updates preserve the section's expanded state. Faults and low-filter
warnings remain visible without expanding settings.
