# App Store privacy label and Google Play Data safety answers (draft)

> Scope: 1.0. `docs/64` A-13, A-25, G-17, G-24, G-26. Every answer must be consistent with `data-inventory.md` and the measurement evidence (network-counter e2e test, SDK scan). Form questions may change; compare against the current form text before submitting (O-10).

## 1. App Store Connect — App Privacy

| Question | Answer | Basis |
|---|---|---|
| Do you or your third-party partners collect data from this app? | **No, we do not collect data from this app** | K12; `data-inventory.md` §1 |
| Resulting label | "Veri Toplanmıyor" (Data Not Collected) | - |
| Tracking | None; no ATT prompt is shown; no `NSUserTrackingUsageDescription` key | F-04 |
| Privacy policy URL | `[URL]` | O-02 |

Note: in Apple's definition, "collection" means data leaving the device and reaching the developer or a third party. A save file that stays on the device does not count as collection. Store purchase transactions are handled by Apple itself; they are not developer data.

### Privacy manifest file (PrivacyInfo.xcprivacy) draft

| Field | Value |
|---|---|
| `NSPrivacyTracking` | `false` |
| `NSPrivacyTrackingDomains` | empty |
| `NSPrivacyCollectedDataTypes` | empty |
| `NSPrivacyAccessedAPITypes` | The "required reason API" categories in use (e.g. `NSPrivacyAccessedAPICategoryFileTimestamp` -> `C617.1`; `NSPrivacyAccessedAPICategoryDiskSpace` -> `E174.1` low-disk warning; `NSPrivacyAccessedAPICategoryUserDefaults` -> `CA92.1`). The exact list is audited from the build output of Capacitor and its plugins (A-13) |

## 2. Google Play Console — Data safety

| Question | Answer | Basis |
|---|---|---|
| Does your app collect or share any of the required user data types? | **No** | K12 |
| Data types collected | None | - |
| Data types shared | None | - |
| Encryption in transit | Since no data is collected, the form does not ask about this section; if it does: the only network traffic is Google Play Billing (TLS), cleartext traffic is disabled (G-18) | - |
| Can users request that data be deleted | Not applicable since no data is collected; all data is on the device, with "Verilerimi sil" ("Delete my data") in the parent area (F-18) | - |
| Independent security review | No | - |
| Commitment to the Families policy | Yes (mandatory if the target audience includes children's age groups) | §3.5 |

## 3. Other Play declarations

| Declaration | Answer |
|---|---|
| Ads | The app contains no ads (G-26) |
| Advertising ID | Not used; `com.google.android.gms.permission.AD_ID` is not in the manifest (G-17) |
| App access | All functionality is unrestricted; no login. Parent gate: answer the question on screen (G-28; `review-notes.md`) |
| Target audience and content | Product owner (ÜS) decision (`docs/64` §3.5; recommendation S2: mixed audience including children's age groups) |
| News, health, finance, government, COVID, VPN, etc. | Not applicable (G-29) |
| Content rating (IARC) | `docs/64` §3.6 table; lowest rating expected |

## 4. Consistency rules

1. If a dependency update adds a network request, `network.spec.ts` turns red; no release ships until this document and the forms are updated.
2. With 1.5 (online), these answers become invalid; the `docs/64` E-01 list applies.
