# Pattern-tool measurement exports

After a scan, the demo can download measurements with names used by FreeSewing or Seamly2D. Exports are created in the browser and are not uploaded.

## FreeSewing JSON

The JSON contains a `measurements` object in millimetres, matching the units shown in FreeSewing pattern measurement examples. It maps bust/chest to `chest`, underbust to `underbust`, waist to `waist`, hips to `hips`, shoulder width to `shoulderToShoulder`, and inside leg to `inseam`.

The scanner's back length is not exported to FreeSewing: the scanner starts at the base of the neck while FreeSewing's `hpsToWaistBack` starts at a different shoulder landmark. Height is not included because it is not a standard measurement in FreeSewing's published measurement list. Chest and hip placement can vary by pattern, so check the selected design's required measurements before drafting.

FreeSewing patterns list their required measurements per design, and its editor accepts a measurement set or manual edits. The downloaded JSON gives you the names and values to enter or adapt; it does not sign in to or upload to a FreeSewing account.

## Seamly2D `.vit`

The `.vit` export uses centimetres and these measurement names: `height`, `bust_circ`, `lowbust_circ`, `waist_circ`, `hip_circ`, `width_shoulder`, `neck_back_to_waist_b`, and `leg_crotch_to_floor`. Only values present in the scan are written.

The file contains body measurements only and no participant name or contact details. Check the values and the measurement definitions in Seamly2D before using them in a pattern.

## Measurement mapping

| FORM / STUDIO | FreeSewing | Seamly2D | Notes |
| --- | --- | --- | --- |
| Height | omitted | `height` | Seamly2D uses cm. |
| Bust / chest | `chest` | `bust_circ` | Confirm bust/chest level for the pattern. |
| Underbust | `underbust` | `lowbust_circ` | Closest named circumference in each tool. |
| Waist | `waist` | `waist_circ` | Confirm waist landmark. |
| Hips | `hips` | `hip_circ` | Confirm the pattern's hip/seat level. |
| Shoulder width | `shoulderToShoulder` | `width_shoulder` | Shoulder-tip span. |
| Back length | omitted | `neck_back_to_waist_b` | FreeSewing HPS-to-waist is not the same landmark. |
| Inseam | `inseam` | `leg_crotch_to_floor` | Confirm the crotch and floor endpoints. |

## References

- FreeSewing, [Measurements we use](https://freesewing.eu/docs/measurements/)
- FreeSewing, [Pattern measurements view](https://freesewing.eu/docs/editor/views/measurements/)
- Seamly2D, [measurement identifiers and descriptions](https://github.com/FashionFreedom/Seamly2D/blob/develop/share/translations/measurements_id_ID.ts)
