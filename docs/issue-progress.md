# Open issue progress

This note tracks what can be prepared in code and what still needs evidence from people using the camera or tape.

| GitHub issue | Work prepared in this checkout | Still needed |
| --- | --- | --- |
| [#2 Map to pattern-making tools](https://github.com/dsplashzone-cell/form-studio-scan/issues/2) | FreeSewing JSON values and Seamly2D `.vit` export, with a documented crosswalk and non-equivalent measurement caveats. | Confirm that the current `.vit` file opens in the user's installed Seamly2D release and adapt any pattern-specific landmarks. |
| [#3 A live camera page](https://github.com/dsplashzone-cell/form-studio-scan/issues/3) | A two-view live capture flow with pose/framing feedback, a stability hold, and stop-camera handling. | Try on real devices and browsers; camera access and permission behavior vary by device. |
| [#4 Compare with real measurements](https://github.com/dsplashzone-cell/form-studio-scan/issues/4) | Consent-first protocol and empty numbers-only CSV template. | Volunteers must consent, be measured, and provide paired tape/scanner numbers. No accuracy results are fabricated. |
| [#6 Camera Silhouette](https://github.com/dsplashzone-cell/form-studio-scan/issues/6) | Live stability/framing feedback and a no-photo issue form to collect reproducible conditions. | A report with device/browser and symptom details is needed to tune the segmentation; no human photos should be submitted. |
