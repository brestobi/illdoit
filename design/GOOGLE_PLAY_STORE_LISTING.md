# IllDOIT on Google Play

English (United Kingdom) · South Africa · Android · `com.hungryapps.illdoit`

## App name (7/30)

```text
IllDOIT
```

## Short description (71/80)

```text
Find local and remote work, post jobs or book services in South Africa.
```

## Full description (1599/4000)

```text
Need someone to paint a wall? Post the job with a budget and compare bids. Looking for a designer? Browse services and check the price and delivery time before you book.

IllDOIT connects people looking for work in South Africa with individuals and organisations hiring for in-person and remote jobs.

Find work
• Search by skill, job or suburb. Save interesting jobs on your phone.
• Check the budget, deadline and whether you can work remotely.
• Apply with your bid and a message. Choose whether to attach your CV.
• Share a job with someone who might be a good fit.

Hire for yourself or your organisation
• Choose an individual employer profile or post under your organisation’s name.
• Describe the work, add photos and set a budget in rand.
• Compare bids and shortlist applicants before deciding who to hire.
• Use job chat to agree on details and review the finished work.

Offer or book a service
• With a job seeker profile, list a service, set your price and tell customers when you can deliver.
• As a customer, describe what you need, review the booking and follow progress in your orders.

How the wallet works
IllDOIT reserves the job budget from the employer’s wallet before publishing the job. If the job expires or is cancelled before anyone is hired, the reserved amount returns to the wallet. For services, the customer reserves the listed price when confirming the booking.

You must be 18 or older to use IllDOIT. Identity verification is required to post a job, apply for in-person work, offer a service or book one. Jobs and services depend on what people list in your area.
```

## Store settings

| Field | Value |
| --- | --- |
| App or game | App |
| Suggested category | Business |
| Website | https://illdoit.space/ |
| Contact email | support@illdoit.space |
| Privacy policy | https://illdoit.space/privacy |
| Account deletion | https://illdoit.space/delete-account |

The [plain text fields](../mobile/fastlane/metadata/android/en-GB/) use en-GB. Match the existing listing’s language and package in Play Console before applying them.

## Store artwork

[App icon](../mobile/fastlane/metadata/android/en-GB/images/icon.png) (512 × 512) · [Feature graphic](../mobile/fastlane/metadata/android/en-GB/images/featureGraphic.png) (1024 × 500)

![IllDOIT feature graphic with the painter from the app](../mobile/fastlane/metadata/android/en-GB/images/featureGraphic.png)

## Release notes for the next build

Use these notes with the build that includes the new Profile options. Preview 3 predates those changes.

```text
Find in-person and remote jobs, bid with an optional CV and share listings. Employers and organisations can reserve a budget, compare bids and shortlist applicants. Browse services, track orders and manage your wallet. Profile now includes privacy and account deletion options.
```

## Publishing notes

- The privacy and deletion pages are live. Confirm support@illdoit.space receives mail and the team can process deletion requests, including associated data and any applicable retention periods.
- Compare the Play upload certificate and highest existing version code with the new signed bundle before uploading an update.
- For a new listing, include 2–8 Android phone screenshots. Show the job feed, a listing with its budget, an application with a bid, employer review, services and orders. Use sample data or an authorised demo account.
- Complete app access, data safety, content rating, ads, target audience and financial features declarations using the shipped build and actual support procedures.
- The website source is in `website/`. The Vercel project currently deploys that directory’s contents from `brestobi/illdoit-website` on `main`. After the listing becomes public, set `VITE_GOOGLE_PLAY_LIVE=true` for the website and rebuild to show the Play button.

[Listing fields](https://support.google.com/googleplay/android-developer/answer/9859152) · [Preview assets](https://support.google.com/googleplay/android-developer/answer/9866151) · [Account deletion](https://support.google.com/googleplay/android-developer/answer/10144311)
