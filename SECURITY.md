# Security notes

## Dependency audit — 2026-12-03

- Fixed the `cross-spawn`, `node-forge`, and `terser` advisories with compatible transitive updates in `package-lock.json`.
- Deferred `minimatch` advisories [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4). Expo SDK 58.1.1's `@expo/fingerprint@0.22.0` requires `minimatch@^10.2.6`; the available forced remediation would downgrade Expo to SDK 52. The affected package is used by Expo's project fingerprint/build tooling, not imported by NotaKu screens.
- Do not force the SDK downgrade. Recheck when Expo SDK 58 or `@expo/fingerprint` publishes a compatible patched range, or by 2027-03-03.
