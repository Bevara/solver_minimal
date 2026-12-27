(async () => {
  /* Le factory du module, capture a l'evaluation du script. `libgpac` est un
   * `var` global, et mm_solver_1.0.1.js comme mm_solver_minimal_1.0.1.js declarent le meme
   * nom : le dernier script charge dans la page ecrase le precedent. Une page
   * qui melange les deux solveurs (la suite karma le fait) pouvait donc
   * instancier le .wasm d'un solveur avec la glue de l'autre, d'ou
   * `LinkError: Import "env" "glGetUniformLocation": function import requires
   * a callable` - la glue de solver_minimal ne fournit pas les fonctions GL
   * qu'attend mm_solver_1.0.1.wasm. Ne se produit que lorsque deux sessions se
   * recouvrent, c'est-a-dire quand une session precedente n'a pas rendu la
   * main (test expire) ; sur un agent lent, un seul depassement de delai
   * faisait ensuite echouer tous les tests suivants de l'autre solveur.
   * On garde donc une reference locale, prise avant qu'un autre script ne
   * puisse ecraser le global. */
  const gpacFactory = libgpac;
  const resolverFactory = bevaraResolver;   // resolver.js
  const ENVIRONMENT_IS_WEB = typeof window == 'object';
  const ENVIRONMENT_IS_WORKER = typeof importScripts == 'function';

  // Include ANSI escape codes convert
  // @link: https://www.npmjs.com/package/ansi-html
  // Reference to https://github.com/sindresorhus/ansi-regex
  var _regANSI = /(?:(?:\u001b\[)|\u009b)(?:(?:[0-9]{1,3})?(?:(?:;[0-9]{0,3})*)?[A-M|f-m])|\u001b[A-M]/

  var _defColors = {
    reset: ['fff', '000'], // [FOREGROUD_COLOR, BACKGROUND_COLOR]
    black: '000',
    red: 'ff0000',
    green: '209805',
    yellow: 'e8bf03',
    blue: '0000ff',
    magenta: 'ff00ff',
    cyan: '00ffee',
    lightgrey: 'f0f0f0',
    darkgrey: '888'
  };
  var _styles = {
    30: 'black',
    31: 'red',
    32: 'green',
    33: 'yellow',
    34: 'blue',
    35: 'magenta',
    36: 'cyan',
    37: 'lightgrey'
  };
  var _openTags = {
    '1': 'font-weight:bold', // bold
    '2': 'opacity:0.5', // dim
    '3': '<i>', // italic
    '4': '<u>', // underscore
    '8': 'display:none', // hidden
    '9': '<del>' // delete
  };
  var _closeTags = {
    '23': '</i>', // reset italic
    '24': '</u>', // reset underscore
    '29': '</del>' // reset delete
  };

  [0, 21, 22, 27, 28, 39, 49].forEach(function (n) {
    _closeTags[n] = '</span>'
  });

  /**
  * Converts text with ANSI color codes to HTML markup.
  * @param {String} text
  * @returns {*}
  */
  function ansiHTML(text) {
    // Returns the text if the string has no ANSI escape code.
    if (!_regANSI.test(text)) {
      return text
    }

    // Cache opened sequence.
    var ansiCodes = []
    // Replace with markup.
    var ret = text.replace(/\033\[(\d+)m/g, function (match, seq) {
      if (seq == '0') {
        r = '';
        ansiCodes.forEach(c => {
          if (c == '3') r += '</i>';
          else if (c == '4') r += '</b>';
        });
        ansiCodes.length = 0;
        return r + '</span>';
      }
      var ot = _openTags[seq]
      if (ot) {
        // If current sequence has been opened, close it.
        if (!!~ansiCodes.indexOf(seq)) { // eslint-disable-line no-extra-boolean-cast
          ansiCodes.pop()
          return '</span>'
        }
        // Open tag.
        ansiCodes.push(seq)
        return ot[0] === '<' ? ot : '<span style="' + ot + ';">'
      }

      var ct = _closeTags[seq]
      if (ct) {
        // Pop sequence
        ansiCodes.pop()
        return ct
      }
      return '';
    });

    // Make sure tags are closed.
    var l = ansiCodes.length
      ; (l > 0) && (ret += Array(l + 1).join('</span>'));

    return ret;
  }

  /**
      * Customize colors.
      * @param {Object} colors reference to _defColors
      */
  ansiHTML.setColors = function (colors) {
    if (typeof colors !== 'object') {
      throw new Error('`colors` parameter must be an Object.')
    }

    var _finalColors = {}
    for (var key in _defColors) {
      var hex = colors.hasOwnProperty(key) ? colors[key] : null
      if (!hex) {
        _finalColors[key] = _defColors[key]
        continue
      }
      if ('reset' === key) {
        if (typeof hex === 'string') {
          hex = [hex]
        }
        if (!Array.isArray(hex) || hex.length === 0 || hex.some(function (h) {
          return typeof h !== 'string'
        })) {
          throw new Error('The value of `' + key + '` property must be an Array and each item could only be a hex string, e.g.: FF0000')
        }
        var defHexColor = _defColors[key]
        if (!hex[0]) {
          hex[0] = defHexColor[0]
        }
        if (hex.length === 1 || !hex[1]) {
          hex = [hex[0]]
          hex.push(defHexColor[1])
        }

        hex = hex.slice(0, 2)
      } else if (typeof hex !== 'string') {
        throw new Error('The value of `' + key + '` property must be a hex string, e.g.: FF0000')
      }
      _finalColors[key] = hex
    }
    _setTags(_finalColors)
  };

  /**
   * Reset colors.
   */
  ansiHTML.reset = function () {
    _setTags(_defColors)
  };

  /**
   * Expose tags, including open and close.
   * @type {Object}
   */
  ansiHTML.tags = {}

  if (Object.defineProperty) {
    Object.defineProperty(ansiHTML.tags, 'open', {
      get: function () { return _openTags }
    })
    Object.defineProperty(ansiHTML.tags, 'close', {
      get: function () { return _closeTags }
    })
  } else {
    ansiHTML.tags.open = _openTags
    ansiHTML.tags.close = _closeTags
  }

  function _setTags(colors) {
    // reset all
    _openTags['0'] = 'font-weight:normal;opacity:1;color:#' + colors.reset[0] + ';background:#' + colors.reset[1]
    // inverse
    _openTags['7'] = 'color:#' + colors.reset[1] + ';background:#' + colors.reset[0]
    // dark grey
    _openTags['90'] = 'color:#' + colors.darkgrey

    for (var code in _styles) {
      var color = _styles[code]
      var oriColor = colors[color] || '000'
      _openTags[code] = 'color:#' + oriColor
      code = parseInt(code)
      _openTags[(code + 10).toString()] = 'background:#' + oriColor
    }
  }

  ansiHTML.reset();

  /* The whole source, read at once. Chrome can end a body early and call it done:
   * the page's own media element left the start of the file in the cache, and a
   * server that compresses it (GitHub Pages) answers the request for the rest
   * with the whole file, compressed, which Chrome cannot append. Fewer bytes than
   * announced is how it shows; the file is then asked again without the cache.
   * The longer of the two is kept: where the page may not see Content-Encoding,
   * the length announced is the compressed one, and can be more than the file. */
  async function readSource(url, options) {
    const response = await fetch(url, options);
    const data = new Uint8Array(await response.arrayBuffer());
    if (response.ok && !response.headers.get("content-encoding") && data.length < +response.headers.get("content-length")) {
      const again = await fetch(url, Object.assign({}, options, { cache: "no-store" })).catch(() => null);
      const whole = again && again.ok ? await again.arrayBuffer().catch(() => null) : null;
      if (whole && whole.byteLength > data.length) return { response: again, data: new Uint8Array(whole) };
    }
    return { response, data };
  }

  async function initSolver() {


    let module = null;

    /* What a new session on the same source uses again, when the page asks for
     * another item of the file ("again" in the message): the URL of the
     * source, its name in the file system and its bytes, which the file system
     * uses as they are, without a copy; the side modules, compiled, what they
     * declare, and the solver, compiled. */
    let kept = null;

    let statusElement = null;
    let graphElement = null;
    let reportElement = null;
    let statsElement = null;

    function get_properties(props) {
      const json_str = JSON.stringify(props);
      var res = module.ccall('get_properties', // name of C function
        'string', // return type
        ['string'], // argument types
        [json_str]);
      return JSON.parse(res);
    }

    function get_property(prop) {
      return module.ccall('get_property', // name of C function
        'string', // return type
        ['string'], // argument types
        [prop]);
    }

    /* asked for by the page while a module is loading: nothing more is linked */
    let destroyed = false;

    function destroy() {
      destroyed = true;
      if (!module) return;
      return module.ccall('destroy', // name of C function
        null, // return type
        [], // argument types
        []);
    }

    function set_properties(props) {
      const json_str = JSON.stringify(props);
      var res = module.ccall('set_properties', // name of C function
        'string', // return type
        ['string'], // argument types
        [json_str]);
      return JSON.parse(res);
    }

    /* What the page may set on the filters of a side module: the member
     * "arguments" of its manifest, which the build puts in the module as a
     * custom section (filters.cmake). A module without it takes none. */
    function declaredArguments(compiled) {
      try {
        return WebAssembly.Module.customSections(compiled, "bevara.arguments")
          .map(section => JSON.parse(new TextDecoder().decode(section)));
      } catch (e) {
        return [];
      }
    }

    /* The value of an argument as GPAC is to read it, or null if it is not one
     * the module declares. It is written again from what was understood, a
     * number or one of the words of a list, and never copied from the page:
     * GPAC splits its options on ':', '@' and '='. */
    function argumentValue(rule, asked) {
      const text = String(asked).trim();
      const n = Number(text);
      const inRange = !(rule.min !== undefined && n < rule.min) && !(rule.max !== undefined && n > rule.max);
      switch (rule.type) {
        case "uint": return /^\d{1,10}$/.test(text) && n <= 0xFFFFFFFF && inRange ? String(n) : null;
        case "int": return /^-?\d{1,10}$/.test(text) && Math.abs(n) <= 0x7FFFFFFF && inRange ? String(n) : null;
        case "number": return text && isFinite(n) && inRange ? String(n) : null;
        case "enum": return (rule.values || []).includes(text) && /^[\w.-]+$/.test(text) ? text : null;
      }
      return null;
    }

    /* The options of GPAC for the arguments the page asks for. Written
     * --<filter>@<name>=<value>, one reaches the filters of that name only,
     * whenever they are created, and nothing in the source or in the graph
     * changes. refused: those no module declares, or not with that value. */
    function filterArguments(asked, declared) {
      const options = [], taken = {}, refused = {};
      const has = (object, name) => Object.prototype.hasOwnProperty.call(object, name);
      for (const name of Object.keys(asked || {})) {
        for (const module of declared) {
          if (!/^\w+$/.test(name) || !has(module, name)) continue;
          const value = argumentValue(module[name], asked[name]);
          if (value === null) {
            refused[name] = "value";
            continue;
          }
          for (const filter of module[name].filters || []) {
            if (/^\w+$/.test(filter)) options.push("--" + filter + "@" + name + "=" + value);
          }
          taken[name] = value;
        }
        if (!has(taken, name) && !has(refused, name)) refused[name] = "unknown";
      }
      return { options: options, taken: taken, refused: refused };
    }

    /* A module compiled from its Response if it can be, from its bytes if not. */
    function compileURL(url, options = { credentials: "same-origin" }) {   // as the linker fetches
      return (WebAssembly.compileStreaming ? WebAssembly.compileStreaming(fetch(url, options)) : Promise.reject())
        .then(compiled => ({ compiled: compiled, streamed: true }), () =>
          fetch(url, options)
            .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error("HTTP " + response.status)))
            .then(bytes => WebAssembly.compile(bytes))
            .then(compiled => ({ compiled: compiled, streamed: false })));
    }

    /* A side module, compiled from its Response. The dynamic linker fetches
     * the bytes and compiles them with WebAssembly.instantiate(bytes), but a
     * browser keeps the compiled code of a module from one visit to the next
     * only when it was compiled from its Response (Chrome keys it by URL):
     * the HTTP cache spared the download, and every visit compiled the module
     * again. dylink_compiled.js hands the result over to the linker.
     *
     * compileStreaming refuses a response that is not served as
     * application/wasm - a blob: URL from a .bvr container, a server that
     * does not know the type - and an older browser may lack it: the bytes
     * are then compiled as before. If that fails too, the result is null and
     * the linker fetches the module itself, reporting the error as it always
     * has.
     *
     * The linker instantiates a compiled module with new WebAssembly.Instance(),
     * which Chrome refuses on the main thread for a module over 8 MB. Called
     * with no imports, the constructor tells without instantiating anything:
     * the refusal is a RangeError, any other error is about the imports - a
     * side module always imports its memory. Such a module is left to the
     * linker, which loads it from its bytes as before.
     *
     * Each module handed over is recorded in `record`, and what it declares
     * goes to `declared`. */
    function compileSideModule(url, record, declared, simd) {
      const start = performance.now();
      return compileVariant(url, simd)
        .then(({ compiled, streamed, simd }) => {
          declared.push(...declaredArguments(compiled));
          if (!instantiable(compiled)) return null;
          record.push({ url: url, ms: performance.now() - start, streamed: streamed, simd: simd });
          return compiled;
        }, () => null);
    }

    /* A module may exist in two builds, with SIMD instructions and without: a
     * browser that does not know them (before Chrome 91, Firefox 89, Safari
     * 16.4) cannot compile the first. The page names the module, not the
     * build: "?simd" added to the URL asks for the one with SIMD. A registry
     * that has none, or a server of files that knows nothing of it, answers
     * with the module as it is.
     *
     * The browser is asked once, with a module of one v128 function, so that
     * nothing is downloaded in vain. */
    let knowsSIMD = null;
    function hasSIMD() {
      if (knowsSIMD === null) knowsSIMD = WebAssembly.validate(new Uint8Array(
        [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
      return knowsSIMD;
    }

    const usesSIMD = (compiled) => WebAssembly.Module.customSections(compiled, "bevara.simd").length > 0;

    /* Should the build with SIMD not be served, not be the one expected or not
     * compile, the other one is taken. */
    async function compileVariant(url, wanted, options) {
      if (wanted && hasSIMD() && !/^(blob|data):/.test(url)) {
        try {
          const result = await compileURL(url + (url.includes("?") ? "&" : "?") + "simd", options);
          return { ...result, simd: usesSIMD(result.compiled) };
        } catch (e) { }
      }
      return { ...await compileURL(url, options), simd: false };
    }

    function instantiable(compiled) {
      if (ENVIRONMENT_IS_WEB) {
        try { new WebAssembly.Instance(compiled, {}); } catch (e) { if (e instanceof RangeError) return false; }
      }
      return true;
    }

    async function init(m) {
      destroyed = false;
      /* Horodatage des grandes etapes, remis a l'appelant avec le message
       * final (message.timings) pour les mesures de performance :
       *   init        reception du message "init"
       *   sideModules un releve par side module que le chargeur a compile et
       *               remis a l'editeur de liens : url, ms (telechargement et
       *               compilation), streamed (depuis la Response, ou les octets)
       *   moduleReady solveur instancie, side modules lies, runtime pret
       *   mainStart   entree dans gpac main() (resolution du graphe + decodage)
       *   firstSegment premier segment media remis a MSE (progressif seulement)
       *   done        gpac_done
       * performance.now() est relatif a l'origine temporelle du contexte (page
       * ou worker) : timeOrigin permet de recaler sur celle de la page. */
      const timings = { timeOrigin: performance.timeOrigin, init: performance.now(), sideModules: [] };
      const message = {
      };
      /* a copy: emscripten makes the instance of the object it is given, and
       * the page may send the same message again */
      const params = { ...m.data.module };
      let args = [];

      params["locateFile"] = function (path, scriptDirectory) {
        if (path == "@MODULE@.wasm" && m.data.wasmBinaryFile) {
          return m.data.wasmBinaryFile;
        }
        return path;
      };

      const module_parameters = m.data.module;
      if (m.data.print) {
        params["print"] = function () {
          if (ENVIRONMENT_IS_WORKER) {
            return function (t) {
              postMessage({ print: t, ref: m.data.args });
            };
          } else if (ENVIRONMENT_IS_WEB) {
            var element = document.getElementById(m.data.print);
            if (element) element.value = ''; // clear browser cache
            return function (text) {
              if (arguments.length > 1) text = Array.prototype.slice.call(arguments).join(' ');
              // These replacements are necessary if you render to raw HTML
              text = text.replace(/&/g, "&amp;");
              text = text.replace(/</g, "&lt;");
              text = text.replace(/>/g, "&gt;");
              text = text.replace('\n', '<br>', 'g');

              // handle \r
              var prevPos = 0;
              var output = '';
              for (var i = 0; i < text.length; i++) {
                if (text.charCodeAt(i) == 13) {
                  output += text.substring(prevPos, i);
                  prevPos = i + 1;
                }
              }

              // convert ANSI colors to HTML
              text = ansiHTML(text);

              if (element) {
                element.innerHTML += text + "<br>";
                element.scrollTop = element.scrollHeight; // focus on bottom
              }
            };
          }
        }();
      }

      if (m.data.printErr) {
        params["printErr"] = function () {
          if (ENVIRONMENT_IS_WORKER) {
            return function (t) {
              postMessage({ print: t, ref: m.data.args });
            };
          } else if (ENVIRONMENT_IS_WEB) {
            var element = document.getElementById(m.data.printErr);
            if (element) element.value = ''; // clear browser cache
            return function (text) {
              if (arguments.length > 1) text = Array.prototype.slice.call(arguments).join(' ');
              // These replacements are necessary if you render to raw HTML
              text = text.replace(/&/g, "&amp;");
              text = text.replace(/</g, "&lt;");
              text = text.replace(/>/g, "&gt;");
              text = text.replace('\n', '<br>', 'g');

              // handle \r
              var prevPos = 0;
              var output = '';
              for (var i = 0; i < text.length; i++) {
                if (text.charCodeAt(i) == 13) {
                  output += text.substring(prevPos, i);
                  prevPos = i + 1;
                }
              }

              // convert ANSI colors to HTML
              text = ansiHTML(text);

              if (element) {
                element.innerHTML += text + "<br>";
                element.scrollTop = element.scrollHeight; // focus on bottom
              }
            };
          }
        }();
      }

      let on_done_resolve = null;
      let on_done_reject = null;

      params["gpac_done"] = (code) => {
        ended = true;
        //const props  = getProperty(["width", "height"]);
        if (code) console.log('(exit code ' + code + ')');

        message["exit_code"] = code;
        timings.done = performance.now();
        message["timings"] = timings;

        if (m.data.bench == true) {
          message.decodeEnd = performance.now();
        }

        if (m.data.dst && !m.data.metadataOnly) {
          try {
            const res = FS.readFile(m.data.dst, { encoding: "binary" });
            if (m.data.mime_type) {
              message["blob"] = new Blob([res], { type: m.data.mime_type });
            }

            else {
              message["blob"] = new Blob([res], { type: "application/octet-stream" });
            }

          } catch (e) {
            console.log("Error reading destination file: " + e);
            message["blob"] = null;
          }
        }

        /* What the file says of itself (metadata.cpp), null if no filter
         * reads it. A solver before this one leaves the member out. */
        message["metadata"] = JSON.parse(module.ccall('get_metadata', 'string', [], []));
        stopWatching();
        /* not the item asked for */
        if (isRefused(true)) {
          message["exit_code"] = 1;
          message["blob"] = message["metadata"] = null;
        }
        /* nothing to show: the last instance answers for what still is */
        if (previous && !message["blob"]) module = previous;
        previous = null;

        /* A pid nothing could be found for does not stop the others, and a
         * session that wrote nothing ends without an error of its own. */
        const unresolved = resolved.filter(r => r.error).map(r => r.error);
        if (unresolved.length) {
          message["printErr"] = unresolved.join("\n");
          if ("blob" in message && !message["blob"] && !code) message["exit_code"] = 1;
        }

        if (ENVIRONMENT_IS_WORKER) {
          postMessage(message);
        } else if (ENVIRONMENT_IS_WEB) {
          on_done_resolve(message);
        }
      };

      /* metadata: true asks for the metadata as soon as they are read, long
       * before the end of the session: null then means that no filter gives
       * any, undefined that the session died before it could tell, for the
       * reason given. They go to m.data.onMetadata, or as a message of their
       * own from a worker; an older page does not ask and gets none. */
      let metadataTold = !m.data.metadata;
      function tellMetadata(found, reason) {
        if (metadataTold) return;
        metadataTold = true;
        if (ENVIRONMENT_IS_WORKER) {
          postMessage({ metadata: found, metadataError: reason });
        } else if (m.data.onMetadata) {
          m.data.onMetadata(found, reason);
        }
      }
      params["on_metadata"] = (json) => tellMetadata(JSON.parse(json));

      /* A trap in a filter kills the main loop without a word to the page:
       * the exception goes to the browser, and gpac_done never comes. The
       * error does not name its session, and several may share the page, so
       * the test is whether this one still turns afterwards. Twice: a filter
       * may hold the thread for seconds, and the timer then fires before the
       * loop has had its turn. */
      let stopWatching = () => { };
      if (m.data.metadata) {
        const scope = ENVIRONMENT_IS_WORKER ? self : window;
        const onError = (e) => {
          if (timings.mainStart === undefined) return;
          const turns = module._session_turns();
          const check = (again) => {
            if (timings.done !== undefined || module._session_turns() != turns) return;
            if (again) {
              setTimeout(check, 500, false);
              return;
            }
            const reason = "the session crashed" + (e.error && e.error.message ? ": " + e.error.message : " on an exception");
            stopWatching();
            /* what waits for the end of the session waits for nothing */
            if (ENVIRONMENT_IS_WORKER) postMessage({ crashed: reason });
            else if (m.data.onCrash) m.data.onCrash(reason);
            tellMetadata(undefined, reason);
            if (previous) module = previous;
            previous = null;
          };
          setTimeout(check, 1000, true);
        };
        scope.addEventListener("error", onError);
        /* the listener holds the instance, memory included */
        stopWatching = () => scope.removeEventListener("error", onError);
      }

      if (m.data.bench == true) {
        message.compileStart = performance.now();
      }

      /* All the side modules start downloading and compiling now, while the
       * solver compiles, where the linker would fetch and compile them one
       * after the other once the solver is instantiated (see
       * compileSideModule). Keyed by the URL the linker asks for. */
      /* Released as soon as it is of no more use: the functions of an instance
       * hold what is declared here, and each instance would hold the one before
       * it, until the browser has no address space left for another. */
      let previous = m.data.again && kept && kept.src === m.data.src ? module : null;
      if (previous) timings.again = true;
      if (!previous) {
        kept = { src: m.data.src, name: null, data: null, type: null, sideModules: {}, declared: [], found: [], solver: null };
        for (const lib of params.dynamicLibraries || []) {
          const url = params.locateFile(lib, "");
          if (!kept.sideModules[url]) kept.sideModules[url] = compileSideModule(url, timings.sideModules, kept.declared, m.data.simd !== false);
        }
      }
      /* those the last session found (defer) are linked at once this time */
      else if (kept.found.length) params.dynamicLibraries = [...new Set([...(params.dynamicLibraries || []), ...kept.found])];
      const store = kept;
      params["compiledSideModules"] = store.sideModules;

      /* The arguments for the filters. One that no module takes ends the
       * session here, before anything is read: the page asked for something
       * else than what it would be shown. With argumentsOptional, the session
       * goes on without it. */
      if (m.data.arguments) await Promise.all(Object.values(kept.sideModules));
      const chosen = filterArguments(m.data.arguments, kept.declared);
      message["arguments"] = { taken: chosen.taken, refused: chosen.refused };
      /* defer: the module that takes an argument may still have to be found.
       * One that none declared is refused at the end of the session. */
      const isRefused = (ended) => !m.data.argumentsOptional
        && Object.values(chosen.refused).some(why => ended || !m.data.defer || why != "unknown");
      if (isRefused(false)) {
        message["exit_code"] = 1;
        message["blob"] = null;
        message["metadata"] = null;
        if (ENVIRONMENT_IS_WORKER) {
          postMessage(message);
          return;
        }
        return message;
      }

      /* Again: the solver is compiled once more at the first of these
       * sessions - emscripten keeps the module it compiled to itself - then
       * kept too. Should it not compile, emscripten loads it as usual. */
      let notInstantiated = null;
      if (previous) {
        if (!kept.solver) kept.solver = compileURL(m.data.wasmBinaryFile).then(r => r.compiled, () => null);
        const solver = await kept.solver;
        if (solver) {
          notInstantiated = new Promise((resolve, reject) => {
            params["instantiateWasm"] = (imports, receive) => {
              WebAssembly.instantiate(solver, imports).then(instance => receive(instance, solver)).catch(reject);
              return {};
            };
          });
        }
      }

      /* defer: { index, patents } - the page names no module, or not all of
       * them: those the file needs are looked for in a catalog, as the session
       * finds out what the file holds (see resolver.js and defer.c). */
      let resolver = null;
      const resolved = [];
      /* GPAC reads its options where the loader wrote them, each time it
       * creates a filter, but takes their number once: places are kept for the
       * arguments of the modules to come. "bevara" is the name of no filter. */
      const PLACES = 8;
      const places = [];
      function chooseMore(declared) {
        const more = filterArguments(m.data.arguments, declared);
        for (const name of Object.keys(more.taken)) {
          chosen.taken[name] = more.taken[name];
          delete chosen.refused[name];
        }
        for (const name of Object.keys(more.refused)) {
          if (more.refused[name] == "value" && !(name in chosen.taken)) chosen.refused[name] = "value";
        }
        for (const option of more.options) {
          if (chosen.options.includes(option)) continue;
          if (!places.length) throw new Error("no place left for the option " + option);
          chosen.options.push(option);
          module.setValue(places.shift(), module.stringToPtr(option), "i32");
        }
      }
      let ended = false;
      if (m.data.defer) {
        const DOWNLOAD_TIMEOUT_MS = 120000;
        const limited = (options) => typeof AbortSignal != "undefined" && AbortSignal.timeout
          ? Object.assign({ signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) }, options) : options;
        resolver = resolverFactory.createResolver(m.data.defer, {
          solver: "@MODULE@",
          base: ENVIRONMENT_IS_WEB ? document.baseURI : self.location.href,
          /* gpac/tools.h: GF_NOT_FOUND, GF_FILTER_NOT_FOUND */
          NOT_FOUND: -53,
          FILTER_NOT_FOUND: -11,
          fetch: (url) => fetch(url, limited({ credentials: "same-origin" })),
          names: () => JSON.parse(module.ccall('defer_cap_names', 'string', [], [])),
          gone: () => ended || destroyed,
          log: (text) => console.log("defer: " + text),
          /* told as it happens: a session that plays in a loop never ends */
          progress: (done) => {
            if (ENVIRONMENT_IS_WEB) window.dispatchEvent(new CustomEvent("bevaradefer", { detail: Object.assign({}, done) }));
          },
          answer: (request, filter) => module.ccall('defer_done', 'number', ['number', 'string'], [request, filter]),
          identify: (request, ext, mime) => module.ccall('defer_identify', 'number', ['number', 'string', 'string'], [request, ext, mime]),
          sourceType: () => store.type,
          /* Everything that may refuse the module is done here, before it is
           * linked; what is returned links it. */
          prepare: async (url, integrity, simd) => {
            const asked = performance.now();
            const options = { credentials: "same-origin" };
            /* either build: a registry may answer with the one without SIMD */
            if (integrity) options.integrity = integrity + (simd && simd.integrity ? " " + simd.integrity : "");
            const compiled = (await compileVariant(url, simd && m.data.simd !== false, limited(options))).compiled;
            const compileMs = performance.now() - asked;
            const missing = module.missingSymbols(compiled);
            if (missing.required.length) throw new Error("it needs symbols @MODULE@ does not export: " + missing.required.slice(0, 10).join(", "));
            if (instantiable(compiled)) store.sideModules[params.locateFile(url, "")] = Promise.resolve(compiled);
            return async () => {
              if (ended || destroyed) throw new Error("the session is over");
              const start = performance.now();
              await module.linkSideModule(url);
              const filters = module.ccall('defer_register', 'string', [], []).split(",").filter(Boolean);
              const declared = declaredArguments(compiled);
              chooseMore(declared);
              store.declared.push(...declared);
              store.found.push(url);
              const result = { url: url, filters: filters, compileMs: compileMs, linkMs: performance.now() - start };
              if (missing.functions.length) result.missingFunctions = missing.functions;
              return result;
            };
          }
        }, resolved);
        timings.defer = resolved;
      }
      params["on_unresolved"] = (json) => {
        if (!resolver) return false;
        resolver.resolve(JSON.parse(json));
        return true;
      };

      /* The full solver's loader has always caught a factory failure; this one
       * let it escape as an unhandled rejection, so a side module that could not
       * be linked posted nothing at all and the page waited until it timed out -
       * which is how the midi and avif demos failed in silence. Report it the
       * same way, with the missing symbols as data when the error carries them
       * (see dylink_report.js). */
      try {
        const starting = gpacFactory(params);
        module = await (notInstantiated ? Promise.race([starting, notInstantiated]) : starting);
      } catch (e) {
        /* A browser may accept the instructions and still not link the build
         * with SIMD: once more, without. */
        if (!previous && m.data.simd !== false && timings.sideModules.some((s) => s.simd)) {
          console.log("The modules with SIMD cannot be linked (" + (e.message || e) + "): the session starts again without");
          stopWatching();
          return init({ ...m, data: { ...m.data, simd: false } });
        }
        module = previous;
        previous = null;
        console.log(e);
        if (ENVIRONMENT_IS_WORKER) {
          postMessage({
            exit_code: -1,
            printErr: "WORKER EXCEPTION in libgpac: " + (e.stack || e),
            error: { name: e.name, message: e.message, missingSymbols: e.missingSymbols || null, sideModules: e.sideModules || null }
          });
          return;
        }
        throw e;
      }
      timings.moduleReady = performance.now();
      const FS = module['FS'];

      //From gpac_pre.js
      const SIZE_I32 = Uint32Array.BYTES_PER_ELEMENT;
      module["SIZE_I32"] = SIZE_I32;
      function stringToPtr(str) {
        const len = module["lengthBytesUTF8"](str) + 1;
        const ptr = module["_malloc"](len);
        module["stringToUTF8"](str, ptr, len);

        return ptr;
      }
      module["stringsToPtr"] = stringsToPtr;

      function stringsToPtr(strs) {
        const len = strs.length;
        const ptr = module["_malloc"](len * SIZE_I32);
        for (let i = 0; i < len; i++) {
          module["setValue"](ptr + SIZE_I32 * i, stringToPtr(strs[i]), "i32");
        }

        return ptr;
      }

      module["stringToPtr"] = stringToPtr;

      if (m.data.bench == true) {
        message.compileEnd = performance.now();
      }

      if (m.data.src) {
        registerFilter("fin", "_fin_register");
        const src = m.data.src;
        /* the name GPAC opens: the URL's last segment, without query or
         * fragment, decoded, and with only the characters a file name keeps
         * everywhere - GPAC turns a "%20" back into a space it then cannot
         * open, and a query would hide the extension it goes by.
         * A fragment that starts with '/' names the file instead: a blob: URL
         * - the tags give one for the source of a .bvr container - has a
         * UUID where the name would be, and GPAC goes by the extension, so
         * the tags append "#/<file name>", which fetch() does not send. */
        const fragment = src.indexOf('#') >= 0 ? src.slice(src.indexOf('#') + 1) : '';
        var fname = fragment.charAt(0) === '/'
          ? fragment.split('/').pop()
          : src.split('#')[0].split('?')[0].split('/').pop();
        try {
          fname = decodeURIComponent(fname);
        } catch (e) { }
        fname = fname.replace(/[^A-Za-z0-9._-]/g, '_') || 'input';
        if (!previous) {
          const read = await readSource(src);
          kept.data = read.data;
          /* fin does not know the type the server gave: the resolver asks for it */
          kept.type = read.response.headers.get("content-type");
        }
        FS.writeFile(fname, kept.data, { canOwn: true });
        kept.name = fname;
        args.push("-i");
        args.push(fname);
      }

      if (m.data.transcode) {
        args = args.concat(m.data.transcode);
      }


      /* Banc de decodage pur, methode documentee par gpac :
       *   gpac -i src reframer:raw=av -o null
       * le reframer force le decodage de toutes les pistes et fout jette le
       * resultat. Pas de vout ni d'aout : rien ne cadence la session, et une
       * piste sans sortie ne declenche pas le STOP qui, en mode vbench,
       * interrompait httpin des la premiere piste non connectee. */
      if (m.data.decodeOnly) {
        registerFilter("fout", "_fout_register");
        args.push("reframer:raw=av");
        args.push("-o");
        args.push("null");
      } else if (m.data.metadataOnly) {
        /* metadata.cpp: takes the picture as it is in the file. With the usual
         * output a decoder would be in the graph, run in the same turn as the
         * filter that gives the metadata, and be over before the session
         * stops. */
        args.push("metaout");
      } else if (m.data.dst) {
        registerFilter("writegen", "_writegen_register");
        registerFilter("fout", "_fout_register");
        args.push("-o");
        args.push(m.data.dst);
      }

      if (m.data.showStats != null) {
        args.push("-stats");
      }

      if (m.data.showGraph != null) {
        args.push("-graph");
      }

      if (m.data.showReport != null) {
        args.push("-r=");
      }

      if (m.data.showLogs != null) {
        args.push("-logs=" + m.data.showLogs);
      }

      if (m.data.noCleanupOnExit != null) {
        args.push("-qe");
      }

      if (m.data.loop != null && m.data.loop == true) {
        args.push("-sloop");
      }

      if (m.data.test != null) {
        args.push("-for-test");
      }

      const GPAC = {};


      function registerFilter(filter_name, register_func_name) {
        const reg_fn = module[register_func_name];

        if (typeof reg_fn !== 'function') {
          console.error(`Can't find function in loader : ${register_func_name}`);
          return false;
        }

        // 1. Convertir la fonction Wasm en pointeur de fonction via addFunction
        // Le second argument spécifie la signature (ici 'pointer' -> 'pointer', noté "ip" ou équivalent selon la version,
        // ou plus simplement géré automatiquement par la signature de la fonction C).
        // En général pour un pointeur de fonction prenant un argument et retournant un pointeur : signature "i i" (int/pointer -> int/pointer)
        const funcPtr = module.addFunction(reg_fn, 'ip'); // 'ip' = retourne un entier (pointer) et prend un argument (pointer)

        // 2. Allouer la chaîne de caractères pour le nom du filtre en mémoire Wasm
        const namePtr = module.stringToPtr(filter_name);

        try {
          // 3. Appeler la fonction C gf_filter_auto_register(const char *name, filter_reg_fun fun)
          module.ccall(
            'gf_filter_auto_register',
            null,
            ['number', 'number'],
            [namePtr, funcPtr]
          );
          console.log(`Filter "${filter_name}" has been registered by the loader.`);
        }catch {
          console.log(`Error : Filter "${filter_name}" has not been registered by the loader.`);
        } finally {
          // Libérer la mémoire allouée pour le nom
          module._free(namePtr);
          // Note : On ne supprime pas funcPtr avec removeFunction si le registre C
          // a besoin de conserver le pointeur de manière permanente pour plus tard.
        }
      }

      //setProperty(args);
      function call_gpac() {

        //FIXME
        module["gpac_done"] = params["gpac_done"];
        module["on_metadata"] = params["on_metadata"];
        module["on_unresolved"] = params["on_unresolved"];
        if (resolver) {
          module._enable_defer();
          resolver.start();
        }
        /* metadataOnly: the usual session, stopped at the metadata - the filter
         * that reads the file gives them before any decoder runs */
        if (m.data.metadata) module._watch_metadata(m.data.metadataOnly ? 1 : 0);
        args.push(...chosen.options);
        const firstPlace = args.length + 1;    // "gpac" comes first
        if (resolver) for (const name of Object.keys(m.data.arguments || {})) args.push(...Array(PLACES).fill("--bevara@" + name));

        GPAC.stack = module.stackSave();
        args.unshift("gpac");
        var argc = args.length;
        var argv = module.stringsToPtr(args);
        for (let i = firstPlace; resolver && i < argc; i++) places.push(argv + module["SIZE_I32"] * i);

        //const gpac_em_sig_handler = module.cwrap('gpac_em_sig_handler', null, ['number']);
        //gpac_em_sig_handler(4);
        //setProperty({"graph":m.data.showGraph != null, "report":m.data.showReport  != null, "stats":m.data.showStats  != null})
        try {
          timings.mainStart = performance.now();
          module["_main"](argc, argv);
        } catch (e) {
          //unwind thrown by emscripten main
          if (e != 'unwind') {
            console.log(e);
          }
        }
      };


      if (m.data.bench == true) {
        message.decodeStart = performance.now();
      }

      if (ENVIRONMENT_IS_WEB) {
        return new Promise((resolve, reject) => {
          on_done_resolve = resolve;
          on_done_reject = reject;
          call_gpac();
        });
      } else {
        call_gpac();
      }
    };

    async function handle_message(m) {
      let res = null;
      switch (m.data.event) {
        case "init":
          res = await init(m);
          break;
        case "set_properties":
          res = set_properties(m.data.properties);
          break;
        case "get_properties":
          res = get_properties(m.data.properties);
          break;
        case "get_property":
          res = get_property(m.data.property);
          break;
        case "destroy":
          res = destroy();
          break;
        default:
      }

      if (ENVIRONMENT_IS_WORKER) {
        if (res && res.then == null) {
          postMessage(res);
        }
      } else if (ENVIRONMENT_IS_WEB) {
        return res;
      }
    }
    return handle_message;
  }

  if (ENVIRONMENT_IS_WORKER) {
    const handle_message = await initSolver();
    addEventListener("message", handle_message);
  } else if (ENVIRONMENT_IS_WEB) {
    window["@MODULE@"] = initSolver;   // the name of the solver, set by CMakeLists.txt
  }
})();
