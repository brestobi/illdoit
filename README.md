# I'll Do It

Welcome to the **I'll Do It** platform repository. It contains the new Expo app, existing Flutter app, public website, and admin console.

"I'll Do It" is a South African work and hustle platform designed to connect people who need jobs done with talented individuals ready to hustle. From digital tasks to physical services, we make it easy to find help or offer your skills.

## 🚀 Key Features

*   **Diverse Hustle:** Browse both Digital and Physical services.
*   **Map Exploration:** Find physical jobs near you using our integrated Map view.
*   **Smart Matching:** Easily post jobs and get connected with verified hustlers.
*   **Secure Payments:** Integrated wallet system for safe financial transactions.
*   **Community Trust:** Ratings, reviews, and ID verification systems ensure a safe and reliable platform.
*   **Real-time Updates:** Push notifications to keep you informed about your orders and applications.

## 🛠 Tech Stack

*   **Mobile:** React Native with Expo and TypeScript in `mobile/`. The existing Flutter app lives at the repository root.
*   **Backend as a Service:** Supabase (Auth, Database, Real-time)
*   **Expo:** Expo Router, TanStack Query, Gesture Handler and Reanimated
*   **Flutter:** Riverpod, GoRouter and Google Maps Flutter
*   **Website:** React and Vite (`website/`)
*   **Admin console:** React, TypeScript, and Vite (`admin/`)

## Repository layout

* [`mobile/`](mobile/README.md) – Expo development project for Android and iOS
* `lib/`, `android/`, `ios/`, etc.: Flutter mobile application
* `supabase/`: shared Supabase schema, migrations, and Edge Functions
* `website/`: public marketing and information website
* `admin/`: internal administration console

Before deploying the December wallet migrations, read the [wallet rollout notes](mobile/README.md#wallet-rollout). They change the APIs used by existing Flutter builds.

Each JavaScript project manages its own npm dependencies. Run npm commands from the relevant project directory.

## 📱 Getting Started

### Expo mobile app

Follow the [Expo setup instructions](mobile/README.md) to install dependencies and configure Supabase. Once configured, run `npm --prefix mobile start` from the repository root.

### Flutter prerequisites

*   Flutter SDK (v3.0+)
*   Dart SDK (v3.0+)
*   Android Studio / Xcode
*   A Supabase project setup

### Flutter installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/brestobi/illdoit.git
    cd illdoit
    ```

2.  **Install dependencies:**
    ```bash
    flutter pub get
    ```

3.  **Configure Environment:**
    Ensure you have your Supabase URL and Anon Key set up in your configuration (refer to `APP_README.md` for specific configuration paths).

4.  **Run the app:**
    ```bash
    flutter run
    ```

## 📖 Documentation

For Flutter architecture and development guidelines, please refer to:
- [`APP_README.md`](APP_README.md): Detailed project structure and features.
- [`ROADMAP.md`](ROADMAP.md): Future development plan.

### Web projects

Run either web project from its own directory:

```bash
cd website && npm install && npm run dev
cd admin && npm install && npm run dev
```

The admin console requires `admin/.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; use `admin/.env.example` as a template. Do not commit environment files or service-role keys.

## 🤝 Contributing

We welcome contributions! Please follow our Git workflow:
1. Create a feature branch (`feature/your-feature`).
2. Commit with meaningful messages.
3. Open a Pull Request.

## 📄 License

This project is proprietary and confidential.

## 💬 Contact

For questions or support, contact the development team at [support@illdoit.co.za](mailto:support@illdoit.co.za).

---
**Happy hustling! 🚀**
