# Blood-my-PHP

**A PHP-hosted browser runner for [Blood](https://github.com/anomalyco/blood), powered by throwaway JS Web Workers.**

Every time you hit Run, the browser spins up a brand-new Web Worker, runs your Blood code under a strict step and time budget, and **kills the worker (`worker.terminate()`)** the second it finishes. Nothing executes on the server, and there's no Docker, no build step, and no database to set up.

---

## What's Inside

- **Throwaway Sandboxes:** Every run gets a fresh `Worker` with its own isolated memory, a 250,000-step budget, a 128-call recursion cap, and a 3.5 s wall-clock timeout. Once it's done, it's gone.
- **Old-School FTP Friendly:** Just drop the contents of `public/` onto any PHP 8.0+ shared host (`public_html/`, `www/`, etc.) and you're live.
- **Zero-Effort Cache Busting:** PHP automatically tacks `?v=<filemtime>` onto CSS, JS, and Worker URLs, so your next FTP upload won't get stuck behind stale browser caches.
- **Flat-File Snippet Sharing:** Share code via `?s=<id>` with 64 KB payload caps and per-IP rate limiting in `public/api.php`, no database required.
- **Built-In Blood Baseline Packages:** Comes with `std.*` and pure-compute first-party `pkg/*` libraries (`public/assets/blood-packages.js`), plus an in-app **Packages** browser so you don't have to guess what's available.
- **Test Runner & Property Shrinking:** Run `test "..."` blocks and property tests with `std.Tape` right in the browser, complete with automatic input shrinking when a test fails.

## Repo Layout

```text
Blood-my-PHP/
├── .github/
│   ├── ISSUE_TEMPLATE/bug_report.md
│   └── workflows/ci.yml           # PHP 8 lint + JS syntax + full test suite
├── public/                        # Upload the contents of this folder via FTP
│   ├── .htaccess                  # Compression & data/ access protection
│   ├── api.php                    # Flat-file PHP 8 snippet sharing API
│   ├── index.php                  # Playground UI
│   ├── assets/
│   │   ├── app.js                 # Editor, examples & ephemeral worker controller
│   │   ├── blood-packages.js      # Blood baseline std.* & pkg/* libraries
│   │   ├── sandbox-worker.js      # Pure-JS Blood lexer, parser & evaluator
│   │   └── style.css              # Dark Blood IDE theme
│   └── data/                      # Runtime snippet & rate-limit storage (gitignored)
│       ├── .htaccess              # Block direct HTTP access
│       └── .gitkeep
├── tests/
│   ├── index.html                 # 14-case automated browser test page
│   └── run.mjs                    # Zero-dependency CLI test runner (used by CI)
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

## Deploying via FTP (PHP 8 Hosting)

1. Upload everything inside `public/` to your webroot (`public_html/`, `www/`, or `htdocs/`).
2. Make sure **PHP 8.0+** is turned on in your hosting panel.
3. Make sure PHP can write to `data/` if you want the **Share** button (`?s=<id>`) to save snippets.
4. *(Optional)* Upload `tests/index.html` to `/tests/index.html` if you want to run the 26-case browser test suite right on your server.

### Security & Non-Apache Servers

- **Storage outside webroot (recommended when available):** Set `BLOOD_MY_PHP_DATA_DIR=/path/outside/webroot` or create a writable sibling folder `../blood-my-php-data/` next to your webroot. `api.php` and `index.php` automatically prefer it over `public/data/`.
- **Nginx / Caddy:** Apache honors `public/.htaccess` and `public/data/.htaccess`, while Nginx and Caddy do not. Add an explicit deny rule if keeping `data/` under webroot:
  ```nginx
  location ^~ /data/ {
      deny all;
      return 403;
  }
  ```
- **Quota & retention:** `api.php` enforces atomic `flock`-locked per-IP rate limiting (20 saves/min), `Content-Type: application/json`, 64 KiB per snippet, a 500-snippet global cap, and automatic 30-day TTL pruning.
- **Embed config:** Treat `data-worker` and `options.workerUrl` as trusted site configuration only (never bind to untrusted user input). `blood-my-php.js` restricts worker URLs to same-origin.

## Included Blood Baseline Packages

- **`std.*`:** `std.text`, `std.bytes`, `std.num`/`f64`/`f32`/`i64`/`u64`, `std.json`, `std.time` + `std.sys.Clock` (`wall`, `utc`, `local`, `format_date`, `format_time`, `format_rfc3339`, `Timer`), `std.sys` (`MemFs`, `Env`, `Stdio`), `std.enc` (`hex`, `base64`, `url`), `std.hash` (`sha256`, `crc32`, `fnv1a`), `std.uuid` (`v4`, `v7`), `std.rand`, `std.path`, `std.url`, `std.mime`, `std.log`, `std.sort`, `Set`, `OrderedMap`, `BTreeMap`, `VecDeque`.
- **First-party `pkg/*` (pure-compute):** `sql`/`bsqlite` (`provide { sql.sqlite.Memory }`), `math`, `csv`, `toml`, `yaml`, `regex`, `diff`, `fuzzy`, `semver`, `md`, `html`, `xml`, `color`, `kv`, `cache` (`Lru`), `graph`, `trie`, `rational`, `decimal`, `jwt`, `verify`.

*(Heads up: native OS, FFI, GPU, and raw-socket packages like `ui`, `pg`, `redis`, `quic`, `tls`, `pty`, `objc`, and `jni` won't run inside a browser Web Worker.)*

## Running Tests

- **In the browser (no tools needed):** Open `tests/index.html` locally, or hit `/tests/` on your web host to run all 26 cases inside fresh Web Workers.
- **From the terminal / CI:**
  ```sh
  node tests/run.mjs
  ```

## License

[MIT](LICENSE)
