# solver
The solver select an optimal arrangement of filters to decode a given source. 
## Publishing it as a runtime

`solver_minimal.json` makes this directory a **runtime** for the Bevara registry: the
main module that accessors link against, named by pages as `using="mm_solver_minimal_1.0.10"`.

```bash
source <emsdk 7.0.5>/emsdk_env.sh      # third_parties/emsdk_vers.txt
bevara publish --build                  # builds .bevara/.build/mm_solver_minimal_1.0.10.js and .wasm, signs, uploads
```

The version is the generation (`set(VERSION "1")` in CMakeLists.txt), the
licence comes from `LICENCE`, and the built-in filters from `loader.js`.
Filters whose `"using"` names `mm_solver_minimal_1.0.10` can only be published once this
runtime is.

## Versions

- **1.0.10**: a file is told by its extension, by the type the server gives, which was lost,
  and by its first bytes, compared with the `signatures` of the catalog (see
  `guesses()` in `resolver.js`). A file with a wrong extension or none is found. A
  catalog without signatures works as before; filters load unchanged.
- **1.0.7**: can look for its filters while it runs, in the catalog the page
  gives (`defer`, see `resolver.js`); without it nothing changes. Filters built
  for 1.0.1 to 1.0.6 load unchanged.
- **1.0.6**: what a page may set on a filter reaches it. A filter declares it twice: in its
  `GF_FilterArgs`, and in the member `arguments` of its manifest, which the build
  puts in the module as a custom section, `bevara.arguments` (`filters.cmake`).
  A message with `arguments: { item: 3 }` is checked by the loader against what
  the modules of the page declare, and becomes `--dcmdmx@item=3`, an option that
  only that filter reads. A name no module declares, or a value out of its type
  or range, is not passed on: the session does not start, unless the message has
  `argumentsOptional: true`. The final message tells what was done, as
  `arguments: { taken, refused }` (a solver before this one leaves it out).
  `again: true`, on the same handler and source, starts a new session on the
  bytes and the compiled modules of the last one, for another item of the file.
  Filters built for 1.0.1 to 1.0.5 load unchanged; the surface is the same.
- **1.0.5**: GPAC at its upstream of 2026-12-12 (ABI 19.2), built with Emscripten
  7.0.5. Filters built for 1.0.1 to 1.0.4 load unchanged.
- **1.0.4**: what the file says of itself goes to the page (`metadata()` of
  the universal tags). A filter that reads a format sets a string property,
  `Metadata`, a JSON object, on its output pid; `metadata.cpp` merges those
  of the session and the loader gives them, as `metadata`, in the final
  message (`null` if no filter gives any; a solver before 1.0.4 leaves the
  member out). A page that asks with `metadata: true` gets them as soon as
  they are set, before the decoding: through `onMetadata` in the page, as a
  message `{ metadata }` from a worker; `null` once data reach the end of the
  chain without any, and `undefined` with `metadataError` when a trap kills
  the session. `metadataOnly: true` stops the session there.
  `get_properties(["pids"])` describes the output pids of every filter with
  all their properties, and `get_properties(["metadata"])` returns the
  metadata during the session and after its end. Filters built for 1.0.1 to
  1.0.3 load unchanged.
- **1.0.3**: the side modules are compiled from their Response
  (`WebAssembly.compileStreaming`), all at once while the solver compiles,
  and handed to the dynamic linker already compiled (`dylink_compiled.js`
  replaces emscripten's `$asyncLoad`): a browser keeps the compiled code of a
  module from one visit to the next only when it was compiled that way, so
  1.0.2 compiled every side module again on each visit. A response not served
  as `application/wasm`, a browser without `compileStreaming`, or a module
  over the 8 MB Chrome accepts to instantiate synchronously on the main thread
  is loaded from its bytes, as before. The time taken for each module is
  reported in `message.timings.sideModules`. A source URL whose fragment
  starts with `/` is written under the name that follows: the universal tags give a source
  taken out of a `.bvr` container as a `blob:` URL, whose last segment is a
  UUID, and GPAC goes by the extension. Filters built for 1.0.1 and 1.0.2
  load unchanged.
- **1.0.2**: the source is written to the solver's file system under the last
  segment of its URL without query or fragment, percent-decoded, with every
  character other than `A-Z a-z 0-9 . _ -` replaced by `_`. 1.0.1 kept the
  segment as it came: GPAC turned a `%20` back into a space it could not
  open, and a query hid the extension. The fetch registry is read from
  `Module`. Filters built for 1.0.1 load unchanged.
- **1.0.1**: the first published version. The universal tags (1.0.8 and
  later) work around its naming by appending `#/<clean name>` to the URL.

## Provenance of lib/libgpac_static.a

The static GPAC library is prebuilt and checked in. Its sources, GPAC (LGPL) with
our changes, are public: [Bevara/Access-open](https://github.com/Bevara/Access-open/tree/mm_solver-1.0.19),
branch `mm_solver-1.0.19`, commit 87eee5f81, with `lib/gpac-file-signatures.patch` applied. It is built from them with

```bash
emconfigure <gpac>/configure --enable-pic --disable-all --enable-fin --enable-fout \
  --enable-writegen --enable-resample --enable-reframer --enable-log --disable-qjs \
  --use-png=no --use-jpeg=no --use-vorbis=no --disable-ogg --use-xvid=no \
  --disable-sdl --extra-libs=-sERROR_ON_UNDEFINED_SYMBOLS=0
emmake make lib
```

under the Emscripten release named in `filters/third_parties/emsdk_vers.txt`.
Rebuild it whenever that tree or that toolchain moves.
