# MyTryp discount for physical hires

Local implementation · 20 December 2026 · Staging verification pending

The [hire reward migration](../supabase/migrations/20261220000001_mytryp_hire_rewards.sql), [callback](../supabase/functions/mytryp-reward/index.ts) and [worker card](../mobile/src/components/MyTrypReward.tsx) are in this repository. The MyTryp checkout contains `README-illdoit.md` with the paired configuration, rollout order and review checklist. The new launcher requires an Android rebuild.

The first version supports percentage changes, a pause control and one use per code. There is no automatic expiry, reversal or replacement on ride cancellation. The MyTryp report tracks cancelled bookings separately. The card in I'll Do It retains the issued code and does not read trip history or redemption status. MyTryp is authoritative at checkout. This rollout covers new hires only.

An individual or organisation hires a worker for a physical job in I'll Do It. The hired worker receives a personal MyTryp promo code. MyTryp controls the discount, initially **10% off the ride fare**. The rate can change without an I'll Do It release.

## Worker experience

1. After a successful hire, the worker sees a private reward card in the job. A pending application, shortlist, digital job or service order does not qualify. A notification can say **Your MyTryp discount is ready** and open the card without exposing the code.
2. The card displays the actual offer supplied by MyTryp, the promo code, any expiry or restrictions, and two actions, **Copy code** and **Open MyTryp**. Explain that at least one verified email address or phone number must match in both apps. The code remains available if the worker leaves to install MyTryp.
3. On Android, launch the passenger app by package `com.hungrydevelopers.tryp`. If unavailable, open its [Google Play listing](https://play.google.com/store/apps/details?id=com.hungrydevelopers.tryp). If the store cannot open, offer the same HTTPS link in a browser. Leave the code accessible on failure. Never put the code, worker details or job information into the store URL. Use the [Android package launcher](https://developer.android.com/reference/android/content/pm/PackageManager#getLaunchIntentForPackage(java.lang.String)) and [Google Play linking guidance](https://developer.android.com/distribute/marketing-tools/linking-to-google-play).
4. The passenger enters the code in MyTryp’s existing **Add promo code** field. MyTryp shows the rand saving, separate fees and final total before booking. Opening the app, copying a code and previewing a fare never consume the reward.

## What stays independent

- I'll Do It owns hiring, work payment and worker access to the reward card. It never books, prices, monitors or pays for travel.
- MyTryp owns promotion settings, code generation, eligibility at checkout, redemption, fare calculation, cancellations and reporting. The worker can take any eligible ride. There is no destination restriction or link between a trip and attendance.
- No shared login, shared database access, permanent account linking, job address, route, pickup, employer information, work budget or travel history passes between apps. Employers cannot see the code or whether the worker used it.
- Strict matching of **current** contacts needs a narrow check between the two backends. A generic public code alone cannot establish a hire or a contact match. The only integration is for the reward. If it is down, hiring, work payments and ordinary MyTryp bookings still work.

## Campaign and amount

MyTryp admin owns a dedicated physical-hire campaign. Start with a percentage value of 10. Permit an authorised admin to change the rate, see when it takes effect, pause new issuance and review change history. Reuse the existing percentage and fixed-rand capabilities if MyTryp later chooses a fixed discount. The I'll Do It app must display the terms returned for the individual code, with no hard-coded fallback percentage.

**Recommended rate policy.** Preserve the terms attached to an issued code through its stated validity. A change from 10% to 5% affects newly issued codes. On a R200 eligible fare the earlier code saves R20 and the later code saves R10. A preview near a rate change must agree with the confirmed booking. Expiry, minimum fare and ride restrictions, if any, must be disclosed before use. Do not invent a default expiry. If a campaign is paused, keep qualifying hires pending for review instead of silently dropping them.

Record the issued terms and actual rand discount separately. MyTryp admin should see issuance, pending delivery, redemption, expiry, reversal and total realised discounts by campaign version. Count a cancelled or reversed ride separately from a completed saving. Mask codes by default and keep contact details out of reports. Confirm how the discount affects driver earnings before launch. Recording the discount does not establish who absorbs it.

## Issue once and verify the right passenger

- Record the reward request with the committed physical hire. Use a stable opaque reference for that assignment. Retry delivery independently of escrow. MyTryp returns the same personal code and terms for repeated requests. Until confirmed, show **MyTryp discount pending**. A worker can install MyTryp later.
- Recommend one single-use code per qualifying hire. Enforce one successful redemption across all passengers, including when one account matches by email and another by phone. Simultaneous booking attempts cannot spend the same code twice.
- Use confirmed contacts from each authentication system. A typed profile phone number is insufficient. Compare email with consistent trimming and case handling, without removing dots or plus tags. Normalise verified phone numbers to international E.164 format. Never count empty, missing or unverified values as a match.
- For promo validation, use a code-specific, authenticated server comparison of verified contacts. Exchange per-reward comparison proofs instead of raw contacts or a searchable directory. Revalidate the signed-in passenger at booking, including after a change of account. Neither app receives the other account’s contact details or which field matched.
- If verification is unavailable, do not consume the code or automatically book at full price. Allow retry. If contacts do not match, explain **Verify the same email or phone number in both apps to use this code.** Keep unrelated promo codes on their usual path.
- A match proves control of a shared contact, not identity. A shared family number can qualify under the requested rule. If stricter identity assurance is ever needed, that would be a separate policy decision.

| Verified email matches | Verified phone matches | Matching decision |
| --- | --- | --- |
| Yes | Yes or no | Allow |
| No | Yes | Allow |
| No | No | Reject and leave the code unused |

MyTryp’s usual booking and promotion rules still apply. Use one atomic booking and redemption decision. On an uncertain result, recover the original booking before allowing a retry. For driver cancellation or no match, recommend restoring the benefit only after MyTryp confirms the original booking cannot still complete. No cashback or deduction from job funds.

## Delivery order

1. **MyTryp** — Extend promotions with campaign versions, personal codes, contact matching, one-use enforcement and discount reporting. Confirm fare, booking fee, driver earnings and reversal treatment.
2. **I'll Do It** — Connect the committed physical hire to reliable issuance. Add the private card, copy action, Android launch and store fallback. No change to how a hire is decided or how escrow settles.
3. **Joint review** — Cover duplicate hire events, delayed issuance, changed rates, wrong accounts, email-only and phone-only matches, unverified numbers, simultaneous use, payment uncertainty, cancellation, installation and returning to the card. Confirm a blocked promotion cannot block hiring or a regular ride.

## Existing source to build on

- I'll Do It’s [pending hire operation](../supabase/migrations/20261220000000_escrow_lifecycle.sql#L183) commits the assignment. [Sign-in](../mobile/src/app/sign-in.tsx) supports verification, while [onboarding](../mobile/src/auth/Onboarding.tsx) also accepts editable profile information.
- In the sibling MyTryp checkout at `~/apps/tryp`, `apps/passenger-flutter/android/app/build.gradle.kts` sets the passenger package. The production Flutter passenger screen already supports promo entry.
- MyTryp’s `supabase/migrations/20260920160000_promotions_and_coupons.sql`, `20261007120000_passenger_ride_quotes.sql` and `20261204140000_book_discounted_ride_fare.sql` provide promotion records, separate preview and booking redemption, and discounted fare handling. `20261220170000_illdoit_hire_rewards.sql` adds campaign versions, private personal codes, eligibility checks and reporting.
