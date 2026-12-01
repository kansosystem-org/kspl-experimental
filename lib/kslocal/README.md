# kslocal

kslocal holds what a program needs when its screen is a browser page that it serves itself, on this machine alone. It has two parts: the rules that guard such a server, and the start of a browser window for the page.

**The rules are not written here.** [`docs/SPEC-local-server.md`](../../docs/SPEC-local-server.md) sets them, with their reasons. kslocal is the code that a server calls to follow them.

## Run it

```kspl
import "kslocal/guard"
import "kslocal/window"
import "std/io"
import "std/mem" { Arena }

fn main(): I32
    defer arena: = Arena(1 << 16)
    $token: U8[guard.TOKEN_BYTES*2] = ::{}
    if !guard.make_token(U8$[]::token)
        return 1
    io.out().s("a token of 48 hex digits was made\n")
    // The page is a file that moves on to the server's URL; the token never goes on a command line.
    if !window.start_window("/tmp/page.html", "/tmp/browser.log", arena)
        io.out().s("no Chrome or Edge was found\n")
    return 0
```

* `guard.make_token(out)` fills 48 hex digits from the OS's random source.
* `guard.authorized(req, token)` reads `Authorization: Bearer <token>` and compares in constant time. `guard.names_this_server(req, authority)` says whether the request names the loopback.
* `guard.guarded(local, headers)` adds the headers that guard an answer.
* `window.start_window(page, log, arena)` starts Chrome or Edge on the page with `--app`. It answers false where none is found, and the caller then chooses what else to do.
* `window.start_tab(page, log, arena)` opens the page in a tab of the default browser instead.
* `window.page_text(url, name, text)` writes the page that is handed to the browser, which moves on to the URL.

Run `make test` from this folder with `ksplc` and a C compiler ([`lib/kslocal/Makefile`](Makefile)). [`lib/kslocal/ksplc.cfg`](ksplc.cfg) declares the package name. A copy of this folder runs the same tests independently.

## What is here

| File | Content |
| :-- | :-- |
| [`lib/kslocal/guard.kspl`](guard.kspl) | The token and its comparison, the `Bearer` header, the check that a request names the loopback, and the headers that guard an answer |
| [`lib/kslocal/window.kspl`](window.kspl) | Each system's browsers that take `--app`, the command that opens a page in one, and the start itself. The tool that opens a tab instead, and the page that is handed over |
| [`lib/kslocal/tests/`](tests/) | Each rule checked on a request parsed from text, and each system's command checked on every system |

Run `ksplc doc lib/kslocal/guard.kspl` or `ksplc doc lib/kslocal/window.kspl` to list the published API.

## Pitfalls

* **Hand the browser a page's path, never the URL with the token.** A command line is open to every user on the machine. The page moves on to the URL ("How the token gets across" in [`docs/SPEC-local-server.md`](../../docs/SPEC-local-server.md)).
* **A started browser is not an opened page.** `start_window` says that a browser started. Keep its log, and tell the person how to open the page by hand.
* **Call the guard on every request, in one place.** kslocal answers what it is asked; a server that forgets to ask on one endpoint is not guarded there.

## Further reading

* [`lib/kslocal/docs/DESIGN-local.md`](docs/DESIGN-local.md) explains why these two parts are a library, and what stays outside it.
* [`docs/SPEC-local-server.md`](../../docs/SPEC-local-server.md) sets the protocol and its security rules.
* [`lib/kslocal/SURFACE.txt`](SURFACE.txt) records the published API. `make surface` writes it. `make test-surface` checks it. See [`docs/SPEC-gates.md`](../../docs/SPEC-gates.md).
* [std](../../std/README.md) introduces kslocal's only dependency.
