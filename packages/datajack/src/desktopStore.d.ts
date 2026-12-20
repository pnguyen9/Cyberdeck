/**
 * The store a build is packaged for, set at build time from `DATAJACK_STORE` (`vite.config.ts`): `steam`, `itch`, or
 * `none` for any other build. Read by the application's root.
 */
declare const __DATAJACK_STORE__: 'steam' | 'itch' | 'none'
