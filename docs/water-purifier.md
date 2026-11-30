# Water Purifier

The detail dialog keeps filter life, water temperature and inlet/outlet TDS
visible, with filter percentages and remaining days instead of duplicate progress
bars. Settings and usage details start collapsed, so occasional controls do
not crowd the daily readings.

Expand **Settings** for the existing six switches and three mode selectors.
Expand **Usage details** for current and total water volumes and durations.
Collapsing either section does not change device state or entity bindings.
State updates preserve the section's expanded state. Faults and low-filter
warnings remain visible without expanding settings.
