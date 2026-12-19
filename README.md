# solver
The solver select an optimal arrangement of filters to decode a given source. 
## Publishing it as a runtime

`solver_minimal.json` makes this directory a **runtime** for the Bevara registry: the
main module that accessors link against, named by pages as `using="mm_solver_minimal_1.0.2"`.

```bash
source <emsdk 6.0.8>/emsdk_env.sh      # third_parties/emsdk_vers.txt
bevara publish --build                  # builds .bevara/.build/mm_solver_minimal_1.0.2.js and .wasm, signs, uploads
```

The version is the generation (`set(VERSION "1")` in CMakeLists.txt), the
licence comes from `LICENCE`, and the built-in filters from `loader.js`.
Filters whose `"using"` names `mm_solver_minimal_1.0.2` can only be published once this
runtime is.

## Versions

- **1.0.2**: the source is written to the solver's file system under the last
  segment of its URL without query or fragment, percent-decoded, with every
  character other than `A-Z a-z 0-9 . _ -` replaced by `_`. 1.0.1 kept the
  segment as it came: GPAC turned a `%20` back into a space it could not
  open, and a query hid the extension. The fetch registry is read from
  `Module`. Filters built for 1.0.1 load unchanged.
- **1.0.1**: the first published version. The universal tags (1.0.8 and
  later) work around its naming by appending `#/<clean name>` to the URL.

## Provenance of lib/libgpac_static.a

The static GPAC library is prebuilt. It reports `GPAC 26.08-DEV` with the
revision string `release`, so the exact GPAC commit is not recorded in the
binary. It is presumably built from the player's GPAC tree
(`filters/third_parties/gpac`, commit 5a9988d13 at the time of writing) -
**to confirm**, with the configure options, before relying on a published
build for compliance.
