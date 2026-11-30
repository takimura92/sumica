This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## sumica product context

- Start with [the development guide](docs/README.md). Read the linked product requirements and design documents relevant to the task before changing behavior.
- Follow the [directory structure](docs/directory-structure.md) and [naming conventions](docs/naming-conventions.md). For schema changes, follow the [Supabase migration workflow](docs/db-migrations.md).
- Check the repository for what is implemented. The Notion-derived diagrams describe the planned system. Treat items listed as undecided as open design decisions.
- Keep furniture and cleaning target IDs stable across layout edits. Track items with separate maintenance histories, such as pillowcases, as distinct targets. Keep places without a 2D layout accessible from the cleaning list.
- In room views, highlight only furniture and cleaning targets that need cleaning in red. Preserve the original colors of all other items.
- Style React Native screens and components with Tailwind CSS classes via Uniwind. Use React Native style props for values computed at runtime, such as furniture coordinates.
- Follow the [UI color palette](docs/design/color-palette.md). Use the shared color tokens in `global.css` instead of hardcoding hex values in components. Use `buttonPrimary` for primary button backgrounds and `primary` for brand accents.
- Import each UI icon from its individual `lucide-react-native/icons/<icon-name>` module. Do not draw custom icons or use handwritten SVG paths for UI icons.
- Keep indoor and outdoor readings distinct. Preserve missing indoor humidity as missing. Present risk scores as indicators of conditions favorable to mite reproduction and explain the contributing factors and missing inputs.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
