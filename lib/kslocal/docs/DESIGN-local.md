# Why kslocal is a library, and what it holds

## Two programs need it, and a library can import neither

**A program can show its screen as a browser page that it serves itself on the loopback.** Such a program needs two things: the guard of a local server, and a browser window for its page.

Both existed before kslocal, each inside one user:

| Part | Where it stood | Who else needs it |
| :-- | :-- | :-- |
| The guard: the token, its comparison, the `Bearer` header, the host check, the answer's headers | Inside `kssrv`, the server | A library whose program serves its own page |
| The window: each system's browsers, the `--app` command, the tab's tool, the handed page | Inside the launchers under `tools/` | The same library |

**A library can import neither `kssrv` nor `tools/`.** `kssrv` is a program, and it links OpenSSL for HTTPS. `tools/` is a leaf, which nothing points at ("Reference direction between documents" in [`../../../docs/SPEC-documents.md`](../../../docs/SPEC-documents.md)). A second copy in the new library would drift from the first, and the guard is where a difference becomes a hole.

**So both parts stand in a library of their own, and their users import it.** kssrv and the launchers are the two users today; a library for a program's own screen is the third. kslocal imports `std` alone, so a program that uses it links nothing more.

## What the guard holds

**The guard is a set of rules over `std/http` values.** Each function takes a request, a token or a header builder, and answers. None holds a socket or a connection's state. So one server calls them from its loop over many connections, and another from a simple loop of its own.

**The rules themselves are not kslocal's.** "Where it listens", "How the token gets across" and "What guards the page in the browser" in [`../../../docs/SPEC-local-server.md`](../../../docs/SPEC-local-server.md) set them, with their reasons. This document does not repeat them.

**`guarded` takes whether the server is for local use.** A server facing outward sends `nosniff` alone, since framing and the referrer are a public site's own choice. The function holds both answers, so the two cannot drift apart.

## What stays in kssrv

**kssrv's connection engine is not here.** It is the accept loop, the table of connections, the timers, TLS, and the routes under `/api/`. Three reasons keep it in kssrv:

* **It is one server's design, not a rule.** It serves many connections on one thread, in constant memory, facing outward too. A program that serves one page to one person needs none of that.
* **It links OpenSSL.** A library that held it would make every user link OpenSSL.
* **The order of the checks is the server's.** kssrv checks the host and the token as soon as a request's head arrives. Where to ask is part of each server's loop; kslocal answers what it is asked.

## What the window holds

**The window is three answers about a page and a browser.**

| Call | What it answers |
| :-- | :-- |
| `start_window` | Starts Chrome or Edge in app mode on this system, or says that none was found |
| `start_tab` | Opens the page in a tab of the default browser, or says that no tool for it started |
| `page_text` | Writes the page that is handed over, which moves on to the URL with the token |

**The lists of browsers and tools, and both commands, take the system as a parameter.** A test on Linux then checks Windows's and macOS's answers too.

**The page is here because the token must stay off every command line.** Each caller hands the browser a page's path. The page's text is one rule, so the launchers and a library share it.

**What the caller does next stays with the caller.** It chooses the window or the tab, and the folder the handed page goes in. It prints how to open the page by hand. The launchers under `tools/` also keep the note of running servers.

**`on_mac` is published.** `std` has no predicate for macOS, and a test of a launcher needs the same answer to name its tool.
