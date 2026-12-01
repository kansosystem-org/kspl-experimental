# ksgui

ksgui gives a native KSPL program a window. The window is a page in a browser that the program starts itself. The program holds the state, the threads and its own network connections; the page is only the screen. The same source runs on Windows and on Linux, and its writer writes no JavaScript.

**This is the first stage**: one window, with labels, buttons, checkboxes, drop-downs, line edits and spin boxes, laid out in columns, rows and grids. It has timers and a way in for other threads. What comes later is the ksgui section of [`../../docs/PLAN.md`](../../docs/PLAN.md).

## Run it

```kspl
import "ksgui/gui" + { Label, Window }
import "std/str" { Str }
import "std/strfmt" as _strfmt

struct Counter //< the program's state: what its handlers read and change
    shown: Label
    count: Sz

fn pressed(counter: Counter$@) //< the button's handler, called on the window's thread
    counter.count += 1
    defer $text: = Str()
    counter.shown.set_text(text.s("Pressed \{counter.count\} times").slice())

fn main(): Void!gui.Run_error
    defer win: = Window("Counter")
    body: = win.body()
    $counter: = Counter::{ .shown = body.label("Pressed 0 times").named("count"), .count = 0 }
    body.button("Press").on_click(counter@, pressed)
    win.run()!
```

Save it as `counter.kspl` in this folder and run `ksplc run counter.kspl`. A browser window opens with a text and a button. Close the window, and the program ends three seconds later.

Run `make test` from this folder with `ksplc` and a C compiler ([`lib/ksgui/Makefile`](Makefile)). It needs no browser. `make panel` builds the example below as a program. [`lib/ksgui/ksplc.cfg`](ksplc.cfg) declares the package name and that it uses [kslocal](../kslocal/README.md), which stands beside this folder.

## The idea

**A program makes its window's parts once, then calls `run`.** Each part comes from the box that holds it, and the call returns a small handle to keep.

| To make | Write | What comes back |
| :-- | :-- | :-- |
| The window | `Window("title")`, with `defer` in front | The window; `win.body()` is the column that fills it |
| A column, a row, a grid | `box.column()`, `box.row()`, `box.grid(2)` | A `Box` to make parts in |
| A text | `box.label("Ready")` | A `Label`: `set_text`, `text` |
| A button | `box.button("Start")` | A `Button`: `on_click`, `set_text`, `set_enabled` |
| A checkbox | `box.checkbox("Beep")` | A `Checkbox`: `on_change`, `checked`, `set_checked` |
| A drop-down | `box.dropdown("Mode", items)` | A `Dropdown`: `on_change`, `index`, `item`, `set_items` |
| A line of text | `box.line_edit("Host")` | A `Line_edit`: `on_change`, `text`, `set_text` |
| A whole number | `box.spin_box("Port", 1, 65535)` | A `Spin_box`: `on_change`, `value`, `set_value` |
| A timer | `win.timer(50, state@, tick)` | A `Timer`: `stop`, `start` |

**Layout has three boxes and one word.** A column puts its parts top to bottom, each as wide as the column. A row puts them left to right, on one text line. A grid fills its cells row by row. `stretch()` lets a part take the free room of its row or column. A grid gives a column the free width with `stretch_column(1)`. A field puts its label first, so a grid of two columns lines up a form.

### One state struct, made before `run`

**A handler is a function and a pointer to the program's own state**, as `on_click(counter@, pressed)` above. KSPL cannot keep a closure, so nothing is captured.

Caution: **The state must live, and stay where it is, as long as the window.** The usual shape does that with no effort: one struct, declared in `main` before `run`, that holds the handles and the program's values. A short handler is written in place: `on_click(state@, fn(state) { state.count += 1 })`.

### Threads, and `post`

**Only the thread that made the window touches a part.** Every call on a part checks this. A call from another thread stops the program, and the message names the call and says to use `post`.

**`win.post(state, call)` is the one way in from another thread.** It queues the call, and the window's thread runs it in a later turn of `run`. It answers false once the window has ended, so a worker knows when to stop:

```kspl
// worker.kspl (a fragment; the whole program is examples/panel/panel.kspl)
if !panel.win.post(panel, fn(pump) { pump.show_answer() })
    break
```

Join every thread that posts before the window is freed. Declared with `defer` before the threads, the window is freed after them.

### Testing with no browser

**`ksgui/testing` holds a page for tests.** A test builds the program's window, holds a `Page`, then presses, writes and reads by each part's name. It sends the same messages as the real page, in the test's own thread.

```kspl
// counter_test.kspl (a fragment; a whole test is tests/panel_test.kspl)
defer $page: = Page(win)
page.click("Press")
assert(page.text("count").equals("Pressed 1 times"), "the press is counted")
page.advance(500I64) // moves the window's clock; timers fire, and nothing sleeps
```

**A part's name is its text**: a button's, a checkbox's, or a field's label. A part whose text changes takes a name of its own with `named()`, as the label `count` does in the program above.

### A program for Windows with no console window

Build the executable with the C compiler's flag for a GUI program:

```sh
ksplc --cflags=-mwindows counter.kspl counter.exe
```

Double-clicked, such a program shows only its browser window. It has no console, so it prints nothing; run it from a terminal without the flag to read what it says.

### Where no browser starts

**`run` starts Chrome or Edge with a window of the page's own.** Where neither is found, it opens a tab of the default browser. Where that fails too, it prints one line and goes on waiting:

```
counter: could not start a browser. Open /tmp/counter-0123456789abcdef.html in one yourself
```

**With `KSGUI_SHOW` set in the environment, `run` starts no browser and prints the page's URL**, token included. Use it on a machine reached from elsewhere, and in a test that drives a real browser.

## What is here

| File | Content |
| :-- | :-- |
| [`lib/ksgui/gui.kspl`](gui.kspl) | The whole API a program uses: the window, the boxes, the six controls, timers, `post` and `run` |
| [`lib/ksgui/testing.kspl`](testing.kspl) | The page for tests |
| [`lib/ksgui/wire.kspl`](wire.kspl) / [`lib/ksgui/hub.kspl`](hub.kspl) / [`lib/ksgui/serve.kspl`](serve.kspl) | The inside: the messages as text, what the threads share, and the server on the loopback |
| [`lib/ksgui/page/`](page/) | The page every ksgui program serves: one HTML file, its script and its look. They are carried inside the executable |
| [`lib/ksgui/examples/panel/`](examples/panel/README.md) | A whole program: the panel of an invented pump, with a worker thread |
| [`lib/ksgui/tests/`](tests/) | The tests: the messages, a window driven by hand, the server asked over real connections, and the panel |

Run `ksplc doc lib/ksgui/gui.kspl` or `ksplc doc lib/ksgui/testing.kspl` to list the published API. `ksplc doc lib/ksgui/gui.Line_edit` shows one entry.

## Pitfalls

* **A handler's state that ends before the window is read after it is gone.** Nothing checks this. Keep the state in `main`, or on the heap for the program's whole run.
* **A long handler stops the window.** Timers, posts and the page's events all wait for it. Hand long work to a thread, and bring the result back with `post`.
* **`text()` on a line edit is the last text the page sent.** The page sends after a short pause, so a handler that runs within that pause still reads the older text.
* **Two parts with one text have one name.** The test page then stops and says so. Name each with `named()`.
* **A handle is good only until its window is freed.**

## Further reading

Every document here is for a person or a model that writes a program with ksgui, except the design, which is for whoever changes ksgui.

* [`lib/ksgui/docs/SPEC-api.md`](docs/SPEC-api.md) sets what each call guarantees: the threads, the lifetimes, what stops the program.
* [`lib/ksgui/docs/SPEC-page.md`](docs/SPEC-page.md) sets the messages between a window and its page, and what the server refuses.
* [`lib/ksgui/docs/DESIGN-gui.md`](docs/DESIGN-gui.md) explains each decision, and what stage 1 leaves out.
* [`lib/ksgui/examples/panel/README.md`](examples/panel/README.md) walks through a whole program and its test.
* [`lib/ksgui/SURFACE.txt`](SURFACE.txt) records the published API. `make surface` writes it. `make test-surface` checks it. See [`docs/SPEC-gates.md`](../../docs/SPEC-gates.md).
* [kslocal](../kslocal/README.md) holds the guard of the local server and the start of the browser. [std](../../std/README.md) is the other dependency.
* [`docs/SPEC-local-server.md`](../../docs/SPEC-local-server.md) sets the rules for a server on the loopback, which ksgui's server follows.
