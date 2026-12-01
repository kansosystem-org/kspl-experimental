# Why a ksgui window is a browser page

## The program is native, and a page is its screen

**A ksgui program is one native executable that holds its state, its threads and its network connections.** Its window is a page in a browser that the program starts. The page shows what the program sends and reports what the person does. It decides nothing.

| What this buys | Why |
| :-- | :-- |
| One source on Windows and Linux | The program draws nothing itself. The browser draws, on both |
| Nothing to ship beside the executable | The page's three files are carried inside it with `embed` |
| Japanese text, an input method, a sharp high-DPI screen, a screen reader | The controls are the browser's own form controls, which already have them |
| A test with no display | The parts live in the program, so a stand-in for the page drives them |

**What it gives up**: the window is a browser's. It has no native menu bar, no tray icon, and no say over its own size or icon. A machine needs Chrome, Edge, or any browser for a tab. A toolkit of native controls has each of these, and costs a backend per operating system.

## The window keeps every part and every value

**The window is retained: the program makes its parts once, and each part keeps its value in the program.** A handle is a pointer to the window and a number, so it is copied freely and kept in the program's state.

* **A read needs no round trip.** `Line_edit.text` answers from what the window holds, on the window's thread, at once.
* **A page that opens again starts from the whole window.** A reload, a browser that crashed, or a second page all get the same frame. Nothing the person left is lost.
* **A test's page needs no browser.** It reads the frames and sends the events, as the real page does.

**What it gives up**: the program holds a copy of each value the page shows. An immediate-mode library holds none, and redraws every frame instead. A page behind a network would pay for each of those frames.

## One thread owns the parts

**Only the thread that made the window touches a part, and every call on a part checks it.** A call from another thread stops the program. The message names the call and says to use `Window.post`.

**`post` is the one way in.** It queues a function and a pointer for the window's thread, as the page's events are queued. A worker thread computes, then posts what to show.

| Choice | Why not |
| :-- | :-- |
| A rule in the documents, with no check | A wrong call then breaks a list far from its cause, some runs in a hundred |
| A lock around every part | Each handler would run under it, and a worker waiting for the handler would deadlock |
| A mark in the type system | KSPL states in types only what ordinary code cannot slip past (Principle 8 in [`../../../docs/DESIGN-principles.md`](../../../docs/DESIGN-principles.md)). A pointer kept in a global slips past |

**The check costs one comparison per call**, of two thread numbers (`thread.current_id` in `std/thread`). It runs in every build, since a release build is where the rare failure would otherwise show.

**`post` after the window's end answers false.** A worker that posts in a loop then ends by itself. The queue is closed, not freed, when `run` returns; the window is freed after the worker is joined.

**A full queue makes a poster wait.** So a worker that produces faster than the window shows cannot grow memory. The window's own thread cannot wait for itself: a post from it into a full queue stops the program and says why.

## A handler is a function and a pointer to state

**A handler is `on_click(state@, fn(state) { … })`: a function, and a typed pointer it is called with.** KSPL cannot keep a closure past the function that built it. So a handler captures nothing ("Why capture is made explicit and escape is forbidden" in [`../../../docs/DESIGN-programming-language.md`](../../../docs/DESIGN-programming-language.md)).

**The caller keeps the state alive, and in place, as long as the window.** No check can hold this, so the documents show one shape that keeps it with no effort: one struct made in `main` before `run`. The struct holds the handles and the program's values, and every handler takes a pointer to it.

**The window keeps a handler without its types, and calls it under its own.** A window holds handlers for many state types in one list. Beside each, it keeps a small function made for that state's type (`via_plain` and its like in `lib/ksgui/gui.kspl`). That function gives the handler and its state their types back, then calls. A call through a pointer of another function type is undefined in the generated C, and the sanitizers report it.

**A part has one handler per event.** A second `on_click` replaces the first. A list of handlers would need a way to take one out again, for a use that one function already serves.

**Only the person's change calls a handler.** `set_text` and its like do not. Where the program's own change also called the handler, a handler that sets a value would call itself.

## Three boxes that are CSS's own

**The page is laid out by CSS, so the layout is CSS's flex and grid under three names.**

| Box | What it does | The CSS under it |
| :-- | :-- | :-- |
| Column | Parts top to bottom, each as wide as the column | A flex column whose items stretch across |
| Row | Parts left to right, each as wide as its content, on one text line | A flex row aligned on the baseline |
| Grid | Cells filled row by row; a column as wide as its widest cell | A grid with `max-content` tracks |

**One word moves free room: `stretch()`.** A part that stretches takes the free width of its row, or the free height of its column. Several share it evenly. A grid has `stretch_column`, which gives one track the free width.

**A call that could do nothing stops the program instead** (Principle 5). `stretch()` on a grid's cell, `span()` outside a grid, and `stretch_column()` on a row each say what to write.

**Size policies, weights and alignment per part are left out.** Toolkits that have them need trial and error where two policies meet. A window of forms and buttons needs three things: which part takes the free room, what lines up in a grid, and the order. A later stage adds a fixed size where an image or a table needs one.

**A field brings its label, and the label takes a place of its own.** `line_edit("Host")` makes a label and an input. In a row they stand side by side, and in a grid they take two cells. So a grid of two columns is a form, with no second kind of box for forms.

**A field with no label is refused.** The label is what a screen reader says for the field, and what a test finds it by. A control with no name is a fault that an accessibility check reports; here it cannot be written.

## A part's name is its text

**A test finds a part by its name, and so does a check in a browser.** The name is the part's text: a button's, a checkbox's, or a field's label. `named()` gives another.

* **Most parts need no second name**, and a test then reads as the person sees the window.
* **Two parts that share a name are not silently told apart.** The test's page stops and says to name them. Picking the first would let a test press the wrong button and pass.
* **The page carries the name too**, as `data-name` on the control.

## The page owns a field while the person writes

**A line edit's text belongs to the page from the first key to the moment the person leaves the field.** The classic fault of this shape is an answer from the program that arrives late and writes over what the person typed since.

| Rule | Why |
| :-- | :-- |
| The page sends the text after a short pause, at Enter, and on leaving the field | One request per key arrives out of step with fast typing, and costs a turn of the loop each |
| It sends nothing during an input method's composition | The text in the field is then a candidate, not the person's. Sent, it would reach a handler as if typed |
| The window keeps the last text sent | `text()` answers at once, and a reload shows it again |
| A text the program sets waits while the person writes in that field | It is shown when they leave the field, unless they wrote more after it was set |
| The window does not send the person's own text back | The page already shows it |

**A spin box follows the same rules**, and sends only a whole number inside its bounds. On leaving the field, a number the program cannot take goes back to the last one it has.

## Requests up, one stream down

**The page reports with HTTP requests, and the program answers with one stream that never ends.** Both are in `std/http`. The page reads the stream with `fetch`.

* **`fetch`, not `EventSource`.** An `EventSource` cannot send a header, so the token would have to travel in the URL's query. A query is written to logs and histories, and the token never goes there ("How the token gets across" in [`../../../docs/SPEC-local-server.md`](../../../docs/SPEC-local-server.md)). `fetch` sends `Authorization` and reads the same stream. The frames keep the server-sent events' format, so any tool for that format reads them.
* **No WebSocket.** Its opening handshake needs SHA-1 and a second framing, which `std` does not hold. A request per event is fast enough: a press shows its change within the screen's next frame.
* **Changes are gathered and sent once per turn of the loop.** A handler that changes ten parts sends one frame.
* **Frames are numbered.** A page that sees a gap asks for the stream again, and starts from the whole window.
* **A part made while a page shows the window sends the whole window again.** It is rare, and one frame of a few kilobytes costs less than a second kind of frame. The page keeps the person's focus and the text they were writing.

**An event is answered 202 before any part sees it.** Only the window's thread reads the parts, so the connection's thread cannot say whether a part takes the change. The window's thread drops an event from an older page, for a part switched off, or of the wrong kind.

## The newest page shows the window

**One page shows the window at a time: the one that opened last.** An older page is told that the window moved, and offers a button to take it back.

**Why the newest wins**: a reload opens the new page before the server has noticed the old one's end. Were the first page to keep the window, the reloaded page would be refused in that moment. The window is not mirrored to several pages: a field written in two pages at once would need an owner among the pages.

## When `run` returns

**`run` returns once the last page has been gone for `GRACE_MS`, or after `Window.close`.** A reload closes the page and opens it again, so the end waits a short time. A page that comes back within it finds every value as it was.

* **The server notices a closed page at its stream**, within a tenth of a second. A page sends nothing on its stream, so a read that ends is the page going.
* **Before the first page, nothing counts down.** A browser that starts slowly ends nothing.
* **A program that dies is noticed by the page**, whose stream ends. The page says that the program has stopped, and its parts cannot be used.

## Opening the browser

**`run` hands the browser a page's path, never the URL.** The URL holds the token, and a command line is open to every user on the machine. The handed page moves on to the URL. kslocal writes its text and starts the browser, as it does for the launchers ([kslocal](../../kslocal/README.md)).

**The handed page goes in the system's folder for such files**: `TMPDIR` or `/tmp` on POSIX, and the user's `TEMP` on Windows. It is written for its owner alone, and removed when `run` returns.

**`KSGUI_SHOW` in the environment prints the URL and starts no browser.** It is an environment variable because the arguments are the program's own. A library that read them would take an option's name away from every program.

## What the server shares with the local server's rules

**The server follows [`../../../docs/SPEC-local-server.md`](../../../docs/SPEC-local-server.md) for where it listens, the host it answers to, the token and the guard headers**, through kslocal. It differs in what it serves, which [`SPEC-page.md`](SPEC-page.md) sets:

| Rule there | Here | Why |
| :-- | :-- | :-- |
| Nothing flows from the server to the page | One stream flows to the page | That page is an editor that asks for files. This page is the program's own screen, and a screen that polled would show a timer's tick late |
| Only the page goes out with no token | The page, its script and its look do | They are the library's own bytes, the same for every program, and hold nothing of this one |
| The page sets its script policy by hashes | The page allows only the server's own script | The server hands out nothing but those three files, so its own origin holds no other script |

**The page puts a program's text into the page as text only.** A label can hold a device's answer, which the program does not control.

## What stage 1 leaves out

Each row is absent by decision. The plan for the later stages is the ksgui section of [`../../../docs/PLAN.md`](../../../docs/PLAN.md).

| Absent | What to do today | Why it waits |
| :-- | :-- | :-- |
| An image, a table, a growing log | — | Each needs its own kind of frame; the first program's forms do not |
| Tabs, splitters, group boxes, menus, dialogs, the clipboard | — | The same |
| A window's size, place and icon | The browser's own | An `--app` window takes a size only with a profile of its own |
| A handler for Enter in a line edit | `on_change`, which Enter calls at once | One event per field covers a form |
| A field with no label shown | Give it a label | A hidden label needs its own rule for what a screen reader says |
| Showing and hiding a part | `set_enabled(false)` | No form of the first program needs it |
| The page's own words in another language | They are English | Three notices, shown when the window cannot be used |
