# Barn environment thresholds

CowPulse checks each barn sensor reading against fixed limits. These are **plain rules, not the AI
model**. The values live in one place in the code, `src/lib/envThresholds.ts`. Keep this document
and that file in step.

## Thresholds

| Sensor (column) | Normal (green band) | Warning | Critical |
|---|---|---|---|
| Temperature (`temp_c`) | 20 – 26 °C | below 18 °C or above 28 °C | below 10 °C or above 35 °C |
| Relative humidity (`humidity`) | 30 – 60 % | below 25 % or above 65 % | below 20 % or above 75 % |
| CO₂, NDIR sensor (`co2_ppm`) | 400 – 800 ppm | above 1,000 ppm | above 2,000 ppm |
| MQ-135 air quality (`mq135_v`) | Rs/R0 ≥ 0.8 (≈ < 450 ppm CO₂-eq.) | Rs/R0 < 0.7 (≈ > 800–1,000 ppm CO₂-eq.) | Rs/R0 < 0.4 (≈ > 1,500 ppm CO₂-eq.) |
| MQ-4 methane / Sui gas (`mq4_v`) | Rs/R0 ≥ 0.8 (≈ < 300 ppm) | Rs/R0 < 0.4 (≈ > 1,000 ppm) | > 5,000 ppm (10 % of LEL) – *not checked, see below* |

### Levels in the app

For each reading the app gives one of four levels:

- **Normal**: the reading is inside the normal range.
- **Outside normal**: the reading is outside the normal range but has not reached the warning
  threshold (for example 27 °C).
- **Warning**: the reading is past the warning threshold.
- **Critical**: the reading is past the critical threshold.

Limits are strict. "Above 28 °C" means a reading greater than 28 °C, so a reading of exactly 28 °C
is not a warning.

### Choices made when applying the source data

- **Only high CO₂ raises an alert.** A reading below 400 ppm means outdoor-level air or sensor
  drift, not a risk. The green band still covers 400–800 ppm.
- **MQ-4 normal limit.** The source gives the normal level as "Rs/R0 ≈ 1.0". The app uses
  Rs/R0 ≥ 0.8 as normal, the same tolerance as MQ-135, so sensor noise around 1.0 doesn't alert.
  To change it, edit `ENV_SENSORS` in `src/lib/envThresholds.ts`.
- **MQ-4 critical (> 5,000 ppm) is not checked.** It needs a ppm calibration curve for this sensor
  and load resistor. The source also recommends a 10–15 s persistence delay before a critical
  methane alarm. That belongs in the collar or barn firmware: the app only sees readings about
  every 30 s.

## Where the app uses them

- **Environment tab**:
  - A note shows where the MQ normal levels came from (Supabase median or demo values).
  - Each history chart shows the normal range as a **translucent green band**. The y-axis always
    grows to include the band.
  - Each tile shows its level (Normal / Low · Warning / High · Critical …).
- **Home tab**:
  - If the **latest** barn reading has any sensor outside its normal range, an alert card appears
    under the date.
  - The card lists each sensor that is out of range, with its value, its normal range and its level.
  - The card is amber for "outside normal" and "warning", and red for "critical". Tapping it opens
    the Environment tab.

The wording is advisory ("check the barn"), not a diagnosis.

## MQ sensor normal level (from Supabase)

The MQ thresholds are resistance ratios, Rs/R0, but the database stores the sensors' **raw output
voltage**. The app converts the voltage to a ratio. With the standard module wiring (sensor in
series with load resistor RL, output measured across RL):

```
Rs / R0 = [(Vcc − V) / V] / [(Vcc − V0) / V0]
```

- `V` is the current reading.
- `V0` is the sensor's voltage in normal air.
- `Vcc` is the supply voltage, 5 V (`MQ_VCC`).

RL cancels out of the formula, so only `Vcc` and `V0` are needed.

**Where V0 comes from:**

1. **Supabase readings.** V0 is the **median** of the sensor's readings over the last 7 days up to
   the latest reading. The median ignores short gas spikes, and the barn's own recent readings
   count as "normal". The app needs at least **20** valid readings (`MIN_BASELINE_READINGS`).
2. **Demo values.** If there are fewer readings, or they can't be loaded, the app uses
   `DEMO_MQ_NORMAL_V`: **MQ135 1.00 V, MQ4 0.80 V**. These are placeholders, not measurements.

The Environment tab says which source is in use (for example "MQ135 1.14 V, median of 2,016
readings, last 7 days"). The green band and the limits are then shown in volts, for example
"≤ 1.35 V (Rs/R0 ≥ 0.8)".

Because the baseline follows the last 7 days, a slow build-up of gas over more than a few days
becomes the new "normal" and won't alert. Sudden rises do alert. For a fixed baseline, calibrate
properly:

1. Pre-heat both sensors at 5 V in clean outdoor air for **24–48 h**.
2. Record each sensor's steady voltage.
3. Use those values as V0 instead of the median.

Hardware notes from the source:

- Many breakout boards ship with a 1 kΩ load resistor, which compresses sensitivity. 10–20 kΩ
  matches the datasheet curves.
- Seasonal temperature and humidity swings (about 10 °C in winter to 45 °C in summer) shift
  metal-oxide sensor resistance. Apply a temperature/humidity correction in firmware to avoid false
  alarms.

## Sources and context

- **Temperature**: ASHRAE Standard 55 and ISO 7730. Pak-EPA's NEQS cover chemical pollutants, not
  thermal comfort. Indoor temperatures in Lahore and Islamabad often reach 30–38 °C in summer.
- **Humidity**: ISO 7730 and ASHRAE 62.1.
  - Above 65 % RH: mold and fungus risk, especially in the monsoon.
  - Below 25 % RH: dry air and respiratory irritation, common in winter and before the monsoon.
- **CO₂**: ASHRAE 62.1 and WHO guidance. Pakistani indoor air quality studies (Gilgit-Baltistan,
  Lahore) use 1,000 ppm as the upper limit for adequate ventilation. 2,000 ppm or more means severe
  air stagnation.
- **MQ-135**: a metal-oxide (SnO₂) sensor. It responds to a mix of gases (NH₃, NOₓ, alcohol,
  benzene, smoke) relative to a clean-air baseline, so it is used here to detect spikes, not to
  check NEQS compliance (NO₂ 80 µg/m³, SO₂ 120 µg/m³ over 24 h).
- **MQ-4**: methane (the main gas in Sui natural gas and CNG) has a lower explosive limit (LEL) of
  50,000 ppm. Leak alarms are usually set at 10–20 % of the LEL.

> **Note:** these limits come from human indoor comfort and air-quality standards. Dairy cattle
> tolerate cooler air well (roughly 5–25 °C is comfortable for them), so a cold winter barn may show
> "outside normal" even when the cows are fine. Adjust the temperature band in
> `src/lib/envThresholds.ts` if the farm needs cattle-specific limits.
