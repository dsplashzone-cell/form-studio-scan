# Real measurement validation protocol

This protocol compares the scanner with tape measurements. It collects numbers only. Do not record names, contact details, photos, video, exact birth dates, or other identifying details.

## Before inviting anyone

- Explain that the scanner is experimental, may be wrong, and is not a substitute for a fitter or a tape measure.
- Explain which measurements will be taken, how paired numbers will be recorded, and that the participant can stop or ask to delete their row at any time.
- Get clear, voluntary consent before measuring. Do not recruit anyone who cannot freely decline.
- Keep the worksheet on the local device. Do not upload it with photos or identifying notes.
- Use a random short participant code. Keep any consent record separate from the measurement worksheet.

## Paired measurements

1. Ask the participant to wear fitted clothing and stand comfortably. Use the same light clothing and posture for both methods.
2. A trained helper takes each tape measurement twice, following the measurement description in `MEAS` in the app. Record both readings in centimetres; if they differ by more than 1 cm, take a third and use the median.
3. In the same session, use the live camera guide or the two-picture page. Give the scanner only the participant's stated height. Never retain camera images or screenshots.
4. Record the scanner output beside the tape value using the blank CSV template. If the scanner omits a value or reports a warning, record it as missing and note the warning category without any personal detail.
5. Before publishing, remove participant codes and any free-text notes. Publish only totals by measurement, sample counts, missing counts, and error summaries.

## Results to report

For each measurement, report the number of complete pairs, missing scanner values, mean signed error (scanner minus tape), median absolute error, mean absolute error, 90th-percentile absolute error, and the percentage within 1 cm, 2 cm, and 5 cm. Keep the two tape readings in the private worksheet so repeatability can be checked; do not publish row-level values.

Do not combine a missing value with zero, and do not describe results as representative of all body types unless the study design supports that claim. Start with a small pilot and state that it is a convenience sample.

## Blank data format

Use one row per participant and measurement. `participant_code` is random and must not be derived from a name or contact detail. Store no photographs.
