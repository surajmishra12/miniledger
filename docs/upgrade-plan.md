# MiniLedger upgrade plan

## Payment Trackers

A tracker records progress toward an agreed amount. It works for freelance projects, deposits, purchases paid in installments, and shared costs. Create one with a **name**, a **total**, and a direction of **Money in** or **Money out**. A person and due date are optional. Use INR, consistent with the current ledger.

- Rename the **Loans** tab to **Ledger**, with **Loans** and **Trackers** views. Add **New tracker** to the existing Add sheet. In a tracker, the primary action is **Record payment**.
- A payment needs an amount and a date that defaults to today. An optional note travels with each payment. Use **Received** for money in and **Paid** for money out.
- Show the total, net received or paid, amount remaining, and a dated history. Derive the balance from the agreed total and payment history. A ₹50,000 tracker with payments of ₹20,000 and ₹15,000 shows ₹35,000 received and ₹15,000 remaining. If payments exceed the total, show the surplus separately. Apply refunds against the original payment.
- Show **Open**, **Settled**, or **Overpaid** from the balance, with **Overdue** when a dated tracker still has an outstanding balance after its due date. Keep corrections and changes to the agreed total visible in history. Archive finished trackers while keeping their history accessible.

## Offline storage and sync

- After the first successful online sign-in and initial sync, load the account's saved ledger immediately on launch. Store loans, people, repayments, trackers, and pending changes in an account-scoped SQLCipher database. Keep receipts on the device. [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- Save an offline change and its queue entry in one local transaction. Update the UI immediately and show **Pending sync** until the API confirms it. Sync automatically on reconnect or app resume. Keep first-time sign-in and account deletion online.
- Use client-generated IDs and idempotent operations to prevent duplicate payments on retry. Pull incremental server changes, including deletions. Detect conflicting edits with record versions and retain the local change until the user resolves it. Require the same account to regain access to its pending queue after sign-out or reauthentication.

## Visual design and performance

- Use black, white, and neutral grays across both themes, with semantic color for meaningful states such as overdue, errors, and sync feedback. Pair color with labels or icons.
- Use a Liquid Glass-inspired floating tab bar and action sheets, with solid surfaces behind balances, forms, and history. On Android, prototype lightweight translucency with an opaque fallback. Support reduced motion and accessible contrast. Apple’s native material is an option if MiniLedger adds iOS. [Apple’s Liquid Glass guidance](https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass) · [Expo GlassEffect](https://docs.expo.dev/versions/latest/sdk/glass-effect/)
- Use the official Expo Native UI skill for the redesign. Capture an Android baseline for time to visible balances, time from Save to visible confirmation, and dropped frames on long lists. Measure again in a release build on a mid-range Android device. Focus on local reads, list virtualization, targeted refreshes, and limiting blur to a few shared surfaces. [Expo Native UI skill](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-native-ui)

## Delivery and verification

1. Measure the current app and build offline storage and sync for the existing ledger.
2. Add Payment Trackers on the same storage and sync path.
3. Apply the shared redesign, profile the app, and update the product, architecture, and design specs.

Verify offline saves across app restarts, reconnect after a lost server response without duplicate payments, competing edits from two devices, and account isolation on a shared device. Verify partial payments, refunds, overpayments, corrections, and archived history. Exercise the existing loan and repayment flows in both themes and test Android back navigation, larger text, and reduced motion.

## Verification results

- Shared, mobile, and PostgreSQL API suites passed 218 tests. Lint, type checks, the API production build, and the Android release build passed.
- On the Android API 35 emulator, initial sync loaded 120 synthetic loans. An offline tracker and a ₹400 payment with a note survived force-stopping the app. After reconnecting, PostgreSQL recorded exactly one tracker and one payment, and the app showed ₹600 remaining on a ₹1,000 tracker.
- With the saved ledger offline, three cold launches reported Android activity start times of 1.20, 1.39, and 1.58 seconds. A six-swipe loan-list pass on the software renderer reported 58 janky frames out of 143. The first pass after reboot with host graphics reported 85 out of 129. Three warmed-up host-graphics passes had 15–27% janky frames and 48–57 ms at the 95th percentile. These measurements are an emulator baseline. Physical-device performance, pre-upgrade timings, and precise save-to-render latency remain unmeasured.

## Android loan-list follow-up

The Android trace showed row view commands around touch cancellation at the start of a drag. The larger measured cost was the UI thread waiting on RenderThread. The median command flush was 39 ms, while the median scroll callback was 1.3 ms in the diagnostic trace.

The comparison used the same API 35 emulator with host graphics, 120 cached loans, and release Hermes bundles in the same native APK. Each pass alternated six 350 ms swipes between `(740, 1800)` and `(740, 800)`. Each install had a warm-up pass. The baseline ran before and after the candidate, and Android frame counters were reset before each measured pass. [Android rendering diagnostics](https://developer.android.com/topic/performance/vitals/render)

| Build | Janky frames over four passes | Per-pass 95th-percentile frame time |
| --- | ---: | ---: |
| Baseline | 139 / 710 (19.6%) | 53–69 ms |
| Delayed row press feedback | 184 / 658 (28.0%) | 57–69 ms |

Texture caching and simpler row drawing also increased missed frame deadlines in their comparisons. All experimental UI changes were reverted. The scrolling jank remains reproducible on the emulator. Physical-device performance remains unmeasured.

## Material 3 loan-list verification

The monochrome redesign uses solid tonal surfaces, simpler loan rows, and native Android ripple feedback. The same API 35 emulator, cached 120-loan ledger, and six-swipe pass were used to compare the pre-redesign UI with the final Material UI. The comparison ran the old build before and after the new build, with a warm-up after each install.

| Build | Janky frames over four passes | Per-pass 95th-percentile frame time |
| --- | ---: | ---: |
| Before the Material redesign | 251 / 620 (40.5%) | 65–69 ms |
| Monochrome Material UI | 172 / 690 (24.9%) | 57–61 ms |

Frame timings vary with emulator load. These results show improvement in this run, with scrolling jank still observable. Physical devices were outside this check.

## Ledger drawing follow-up

The later trace again pointed to RenderThread. Before the fix, the median command flush was 32.9 ms and the median scroll callback was 2.2 ms. Moving the search and filter toolbar outside the list eliminated the sampled header prop updates, but that change alone produced more janky frames in its paired run.

The final layout keeps the toolbar stationary and uses text, a balance, and a single divider for each Ledger loan row. The trace showed 1.7 clip commands per captured draw frame, down from 10.5, and median command flush fell to 13.7 ms. Home and person-detail loan rows retain their direction badges.

The benchmark used the same API 35 emulator, 120 cached loans, release Hermes builds, and six alternating 350 ms swipes per pass. Each build ran four measured passes with counters reset per pass. The baseline ran before and after the candidate.

| Build | Janky frames over four passes | Per-pass 95th-percentile frame time |
| --- | ---: | ---: |
| Previous Home and navigation build | 304 / 511 (59.5%) | 69–117 ms |
| Fixed toolbar and simplified Ledger rows | 240 / 614 (39.1%) | 57–65 ms |

The baseline jank rate varied from 44.4% to 81.3% by pass, and the revised build ranged from 37.5% to 42.4%. Some frame deadlines are still missed. Physical-device performance remains unmeasured.
