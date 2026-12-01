# ksgui — the messages between a window and its page

**This document sets what a ksgui program's server answers, and the messages that pass between the program and its page.** The page is ksgui's own, the same for every program, so its reader is whoever changes ksgui or checks a program from outside. A program's writer needs only [`SPEC-api.md`](SPEC-api.md).

**The server follows [`../../../docs/SPEC-local-server.md`](../../../docs/SPEC-local-server.md) for four things**, and this document does not repeat them. It listens on the loopback alone. It answers only to the loopback's name. It asks for the token as set there. Every answer carries the guard headers. That document is the canonical source for those rules.

**It differs from that protocol in one direction: the program sends to the page.** There, only the page asks. Here, the page is the program's own screen, so the program sends each change as it happens, on one stream.

## What the server answers

| Request | Token | Answer |
| :-- | :-- | :-- |
| `GET /`, `GET /index.html` | not needed | 200, the page |
| `GET /ksgui.js`, `GET /ksgui.css` | not needed | 200, the page's script and its look |
| `POST /api/event` | needed | 202 `{}` once the event is queued for the window |
| `GET /api/stream` | needed | 200, a stream of frames that does not end by itself |

**The three files that need no token are the library's own bytes**, the same for every program. They hold nothing of the program that serves them.

**The page states its own policy in a `<meta>`**: `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'`. So the page runs the server's own script alone, and asks the server alone.

### How it refuses

**The checks run on a request's head, before its body is waited for.** They run in the table's order. Every refusal says what happened in its body, holds no token, and ends the connection.

| Order | Status | When |
| :-- | :-- | :-- |
| 1. The request's form | 400 | The head cannot be read |
| | 413 | The head names a body longer than 65536 bytes |
| | 431 | The head is longer than `std/http` reads |
| 2. The host | 403 | `Host` names anything but the loopback, the page included |
| 3. The token | 401 | No token, or another token, on anything but the three files |
| 4. The path | 404 | A path the server does not have |
| | 405 | `/api/event` with another method than POST, or `/api/stream` with another than GET |
| 5. The body | 400 | An event's body is not an event (below) |
| | 503 | The program has ended its window |

**A request without the token learns nothing of the paths**: 401 comes before 404 and 405.

## What the page sends: an event

**An event is one JSON object in the body of `POST /api/event`.**

| Member | Value |
| :-- | :-- |
| `page` | The number this page's stream was given (below), above 0 |
| `id` | The part's number, above 0 |
| `kind` | `"click"`, `"text"`, `"check"`, `"choose"` or `"number"` |
| `value` | By kind: none for a click; a string; `true` or `false`; an item's place from 0; a whole number |

```
{"page":1,"id":6,"kind":"click"}
{"page":1,"id":3,"kind":"text","value":"pump-7"}
```

**202 says that the event is queued, not that a part took it.** The window drops an event without a sign where:

* `page` is not the page that shows the window now;
* no part has that `id`, or the part is of another kind than `kind` needs;
* the part is switched off;
* a `choose` names no item, or a `number` is outside the spin box's bounds.

**The page sends its events one after another**, so they arrive in the order the person made them.

### When the page sends a field's text

| Rule | Detail |
| :-- | :-- |
| After a pause | 150 ms after the last change with no further one |
| At once | At Enter, when the person leaves the field, and when the page closes |
| Never during a composition | From `compositionstart` to `compositionend`, and for an input event that says `isComposing` |
| Only a changed text | A text equal to the last one sent is not sent again |
| Only a whole number, for a spin box | Not empty, a whole number, within the bounds |

## What the program sends: frames

**The stream's body is in chunks, and holds frames in the format of server-sent events**: `data: `, one JSON object on one line, then an empty line. A line that starts with `:` is a comment, which a reader skips. The page reads the stream with `fetch`, which sends the token's header.

### The whole window

**A stream's first frame holds every part.** So does a later frame, after the program made a part.

```
data: {"n":1,"page":1,"title":"Pump panel","parts":[{"id":1,"kind":"column","in":0,"name":""},{"id":2,"kind":"button","in":1,"name":"Go","text":"Go","off":false}]}
```

| Member | Value |
| :-- | :-- |
| `n` | The frame's number |
| `page` | The number given to this stream. A later stream's is larger |
| `title` | The window's title |
| `parts` | Every part, in the order the program made them. A part's holder stands before it |

| Member of a part | On | Value |
| :-- | :-- | :-- |
| `id` | all | Its number, from 1. Part 1 is the body |
| `kind` | all | `column`, `row`, `grid`, `label`, `button`, `checkbox`, `dropdown`, `line_edit` or `spin_box` |
| `in` | all | The `id` of the box that holds it; 0 for the body |
| `name` | all | The name a check finds it by; the page sets it as `data-name` |
| `stretch` | where set | `true`: it takes the free room along its holder |
| `span` | where above 1 | How many columns of its grid it takes |
| `columns`, `wide` | grid | The number of columns, and the places of those that take the free width |
| `low`, `high` | spin box | Its bounds, both included |
| `text` | all but boxes | A label's or a button's text, the text beside a checkbox, a field's label |
| `off` | controls | `true`: the person cannot use it |
| `items`, `index` | drop-down | The items' texts, and the chosen one's place |
| `value` | line edit | Its text |
| `checked` | checkbox | Its mark |
| `number` | spin box | Its number |

### A change

**Every other frame holds only what changed since the frame before it**, for the parts that changed.

```
data: {"n":2,"set":[{"id":3,"value":"pump-2"},{"id":6,"off":true}]}
```

**`set` holds one object per changed part**: its `id`, and those of `text`, `off`, `items`, `index`, `value`, `checked` and `number` that changed. A new title travels as `title` beside `set`.

### Numbers, and the end of a stream

| Rule | Detail |
| :-- | :-- |
| Frames are numbered one by one | A frame of changes has the number after the frame before it. A page that sees another number opens the stream again, and starts from the whole window |
| One page shows the window | The stream that opened last. An older stream gets `data: {"moved":true}` as its last frame, and ends |
| The program ends its window | Every stream gets `data: {"closed":true}` as its last frame, and ends |
| A page that does not read | Once 4 MiB of frames wait for it, its stream ends with nothing said. It opens the stream again |
| A stream that ends with nothing said | The page says that the program has stopped, makes its parts unusable, and asks for the stream again each second |

**The server knows that a page is there by its stream alone.** A page sends nothing on its stream, so the connection's end is the page going.

## What the page does with a frame

* **It puts every text into the page as text**, never as markup.
* **A value for a field the person is writing in waits.** The page shows it when they leave the field, unless they wrote more since. A frame that holds the whole window keeps the focus where it was, and the text being written.
* **It takes the token from the URL's fragment once**, as the local server's protocol sets. It keeps the token in the tab's `sessionStorage`, and removes it from the URL.
* **It sets the document's language to the browser's**, since the program's texts are the person's.
