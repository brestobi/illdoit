# I’ll Do It design system

[Browse all 40 assets and try the motion previews](index.html) · [Contact sheet](asset-catalog.png) · [Asset inventory](assets/README.md)

Extract the full kit before opening the catalog. It works offline. Use the bookmark and booking controls to see the transitions, then choose a category to download individual SVGs or PNGs.

## Creative direction

A warm, energetic South African marketplace. Photography gives services a human feel, while bold typography and small illustrated accents keep the interface friendly. The existing Expo app uses DM Sans, warm paper, ink, yellow and mint. Preserve that identity and build components around it.

## Tokens

| Use | Token | Value |
|---|---|---|
| Page | Paper | #FAFAF7 |
| Cards | White | #FFFFFF |
| Main text | Ink | #191C21 |
| Secondary text | Muted | #626871 |
| Divider | Line | #E6E6E1 |
| Primary action | Gold | #FFCE39 |
| Success | Mint | #D9F3E6 |
| Success text | Green | #14674B |
| Display font | DM Sans ExtraBold | Existing app font |
| Body font | DM Sans Regular | Existing app font |
| Card corners | 18 px | Existing app scale |
| Banner corners | 24 px | Existing app scale |

Use 4 px spacing increments. Keep controls at least 44 px high. Keep one primary action per screen. Images should use real provider work with consent, avoid generic stock imagery of identifiable workers.

## App screens

[Jobs](previews/jobs.png) · [Job details](previews/job-detail.png) · [Share sheet](previews/share.png) · [Exported card](previews/job-card.png) · [Website](previews/website.png) · [Services](previews/services.png) · [Orders](previews/orders.png) · [Sign in](previews/sign-in.png)

The sample market at `/preview` uses fictional job and service data. Saved items last for the preview session. Application and booking previews show the review and confirmation steps without sending requests or moving money.

The share icon appears below the bookmark on open jobs and alongside the location on the detail screen. The share sheet generates a PNG on the device. A QR code points to the same listing as the text link. The included sample card points to a local development preview. For real jobs, deploy the website route and follow the [link configuration](../mobile/README.md#sharing-jobs).

## Motion in the app

| Interaction | Timing | Behaviour |
| --- | --- | --- |
| Press and release | 90 / 160 ms | Scale to 98% and restore |
| Active tab | 160 ms | Gold highlight |
| Content and card entry | 200 ms | Fade with a 6 px rise and 35 ms stagger for up to six cards |
| Bookmark and success | 95 / 140 ms | Grow to 112% and settle |
| Loading cards | 750 ms each way | Pulse while data loads |
| Progress | 180 ms | Follow the current step or reported value |

The new motion components respect the system reduced-motion preference. Text labels and filled icons also communicate state. Identity progress counts successfully uploaded documents. Keep payment confirmations tied to the server response.

## Source files and exports

The editable SVGs are ready for a vector editor. In the repository, make lasting changes in [artwork.ts](../mobile/src/components/artwork.ts) and [Hero.tsx](../mobile/src/components/Hero.tsx). The export command overwrites the generated files. [Visuals.tsx](../mobile/src/components/Visuals.tsx) provides animation components, [JobShare.tsx](../mobile/src/components/JobShare.tsx) lays out the job card and [theme.ts](../mobile/src/theme.ts) defines the colours, fonts and spacing.

To regenerate the artwork from the repository, use the Node version pinned in `mobile/.nvmrc`. Start at the repository root.

```sh
cd mobile
npm ci
cd ../design
npm ci
npm run export
```

This writes the SVGs, PNGs, catalog manifest, licensed fonts and Expo icons. Rebuild the native app to pick up icon changes. The contact sheet and screen captures are snapshots from the browser and need refreshing separately after design changes.
