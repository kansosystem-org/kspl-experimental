# ksgui — what a program can rely on

**This document is the agreement between ksgui and a program that uses it.** It sets what each call guarantees, what stops the program, and how a test drives a window. The calls themselves, with each parameter, are listed by `ksplc doc lib/ksgui/gui.kspl` and `ksplc doc lib/ksgui/testing.kspl`. The first program is in [`../README.md`](../README.md).

Words used below:

| Word | What it means here |
| :-- | :-- |
| window | A `Window`: the parts, the timers and the loop of one program |
| part | One thing in the window: a box, a label or a control |
| box | A part that holds parts: a column, a row or a grid |
| control | A part the person uses: a button, a checkbox, a drop-down, a line edit, a spin box |
| field | A control that takes a label before it: a drop-down, a line edit, a spin box |
| handle | The small value a call returns for a part (`Label`, `Button`, …). It holds a pointer to the window |
| the window's thread | The thread that called `Window("…")` |
| page | The browser page that shows the window, or the `Page` of `ksgui/testing` in its place |
| turn | One pass of the loop in `run`: it takes queued work, fires the timers due, and sends what changed |

## Threads

| Rule | What happens otherwise |
| :-- | :-- |
| **Every call on a window, a handle or a timer comes from the window's thread**, `Window.post` alone excepted | The program stops. The message names the call, and says to hand the work over with `Window.post` |
| **`Window.post` can be called from any thread** | — |
| **Every handler, timer function and posted function runs on the window's thread**, inside `run` | — |
| **Calls posted by one thread run in the order it posted them** | — |

**`post` answers true when the call is queued, and false once the window has ended.** After false, the call never runs. `post` before `run` queues the call, and `run` then runs it.

**A `post` from another thread waits while 1024 calls and events are queued.** A `post` from the window's thread does not wait: with the queue full it stops the program, and the message says why.

## Lifetimes

| Value | It must stay valid, and in place |
| :-- | :-- |
| The state given to `on_click`, `on_change` and `timer` | Until the window is freed |
| The state given to `post` | Until the posted call has run, or `post` answered false |
| A text passed to a call (`set_text`, a label, the items) | Only during the call: ksgui copies it |
| A window | Until every thread that posts to it has been joined |

Caution: **Nothing checks these four.** A state that ends early is read after it is gone.

**A handle is valid until its window is freed.** A view a call returns (`Label.text`, `Line_edit.text`, `Dropdown.item`) ends at the next change of that part. The text a `Line_edit` handler is given ends when the handler returns.

## Parts and layout

**A part is made from the box that holds it, and goes at the box's end.** It cannot be moved or removed. `Window.body` is a column that fills the window.

| Box | Where its parts go | What `stretch()` on a part gives it |
| :-- | :-- | :-- |
| Column (`column()`, and the body) | Top to bottom, each as wide as the column | The free height, shared evenly among the parts that stretch |
| Row (`row()`) | Left to right, each as wide as its content, on one text line | The free width, shared the same way |
| Grid (`grid(n)`, `n` from 1 to 32) | Cell by cell, row by row. A column is as wide as its widest cell | Nothing: the program stops. `stretch_column(i)` gives column `i` the free width, counted from 0 |

**A field takes two places: its label, then the field.** In a grid they are two cells. `span(k)` on a part of a grid lets it take `k` columns; on a field, the field takes them and the label keeps one.

**A part's name is its text unless `named()` gives another**: a button's text, a checkbox's text, a field's label. A box has no name unless `named()` gives one.

## Values and handlers

| Control | The value the window keeps | Read | Set | `on_change` gets |
| :-- | :-- | :-- | :-- | :-- |
| `Checkbox` | Whether its mark is set; clear at first | `checked` | `set_checked` | The new mark |
| `Dropdown` | The chosen item's place, from 0; the first at first, and after `set_items` | `index`, `item` | `set_index`, `set_items` | The new place |
| `Line_edit` | Its text, in UTF-8; empty at first | `text` | `set_text` | The new text |
| `Spin_box` | A whole number within its bounds, both included; the lower bound at first | `value` | `set_value` | The new number |

* **A handler is called only for the person's change.** No `set_…` call calls one.
* **A part has one handler per event.** Setting it again replaces it.
* **A read answers from what the window keeps.** It does not ask the page.
* **A line edit's text reaches the window after a pause of 150 ms without a key, at Enter, and when the person leaves the field.** During an input method's composition nothing is sent.
* **`set_text` on a line edit the person is writing in is shown when they leave the field**, unless they wrote more after the call. The same holds for `set_value` on a spin box.
* **A control that `set_enabled(false)` switched off takes no change from the person.**

## Timers

**`Window.timer(every_ms, state, call)` calls `call` every `every_ms` milliseconds while `run` runs.** The interval is 1 ms or more.

* **The first tick comes one interval after `run` starts**, or after `Timer.start`.
* **A tick that is late is not made up.** After a handler that took five intervals, one tick runs, and the next comes one interval later.
* **`Timer.stop` ends the ticks until `Timer.start`.**

## The loop

**`Window.run` shows the window and returns when the window has ended.** A window runs once: a second `run` returns at once.

| The window ends when | Then |
| :-- | :-- |
| The last page has been gone for `GRACE_MS` (3000 ms) | `run` returns |
| A handler calls `Window.close` | `run` returns after that turn, and the page says that the program has ended |

* **Before a first page has opened, the window does not end by time.**
* **A reload ends nothing**: the page comes back within the grace time, and shows every value as it was.
* **What changed in one turn goes to the page as one message.**
* **A part made while a page shows the window appears on that page.**

**`run` fails before it shows anything** where the loopback gives no port (`no_listener`), the OS gives no random bytes (`no_token`), or no thread starts (`no_thread`).

### What `run` starts and prints

| The environment | What `run` does |
| :-- | :-- |
| `KSGUI_SHOW` is not set | It prints `<program>: opening http://127.0.0.1:<port>/ in a browser`. It starts Chrome or Edge with a window of the page's own, or else a tab of the default browser. Where neither starts, it prints `<program>: could not start a browser. Open <file> in one yourself` to standard error |
| `KSGUI_SHOW` is set, to any value | It prints `<program>: open http://127.0.0.1:<port>/#t=<token>`, and starts no browser |

**The file handed to the browser stands in the folder `TMPDIR` names, or `/tmp`; on Windows, in the folder `TEMP` or `TMP` names.** Only its owner can read it on POSIX. `run` removes it when it returns, with the browser's start-up log beside it.

## What stops the program

Each of these is a mistake in the program's own text, so the program stops with a message that names the call.

| The call | Stops when |
| :-- | :-- |
| Any call but `post` | It comes from another thread than the window's |
| `stretch()` | The part is in a grid, or is the body |
| `span(k)` | The part is not in a grid, or `k` is below 1 or above the grid's columns |
| `grid(n)` | `n` is below 1 or above 32 |
| `stretch_column(i)` | The box is not a grid, or it has no column `i` |
| `dropdown`, `line_edit`, `spin_box` | The label is empty |
| `spin_box(label, low, high)` | `low` is above `high` |
| `Spin_box.set_value`, `Dropdown.set_index` | The value is outside the bounds, or no item stands at that place |
| `timer` | The interval is below 1 ms |
| `post`, from the window's thread | The queue is full |

## Testing with `ksgui/testing`

**`Page(win)` is a page with no browser.** It sends the window the same event messages as the real page, and shows what the window's messages say. It runs in the test's thread and opens no socket.

| Call | What it does |
| :-- | :-- |
| `click(name)`, `type(name, text)`, `check(name, on)`, `choose(name, item)`, `set_number(name, value)` | What a person does to the part of that name. `type` replaces the field's text |
| `text(name)`, `checked(name)`, `number(name)`, `enabled(name)`, `has(name)`, `title()` | What the page shows. `text` gives a line edit's content, and a drop-down's chosen item |
| `advance(ms)` | Moves the window's clock on. Each timer fires at its own time, in order. Nothing sleeps |
| `await_post()` | Waits until one call posted by another thread has run |
| `close()`, `reload()` | The page goes, or goes and comes back |
| `ended()`, `moved()` | Whether the window has ended; whether a newer page took the window |

* **The clock starts at 0 and moves only by `advance`.** So the grace time and every timer are exact in a test.
* **A wrong request stops the test with a message.** It stops where no part has that name, or several have. It stops for a part of another kind, a control that is switched off, and a number outside the bounds.
* **`run` is not called in such a test.** The page drives the window's turns itself.
* **This page has no focus.** A text the program sets shows at once, where a browser's page waits until the person leaves the field.
