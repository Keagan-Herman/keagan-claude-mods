---
paths:
  - "**/*.dart"
  - "**/pubspec.yaml"
---

# Flutter and Dart

- Run `dart analyze` on changed files and `flutter test` for the touched feature before calling it done.
- Prefer const constructors and small widgets; keep build methods free of side effects.
- Follow the state management the project already uses; do not add a new one.
- After changing `pubspec.yaml`, run `flutter pub get` and say if native config (`android/`, `ios/`) also needs a change.
