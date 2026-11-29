# What is left

**This page holds every plan for the work not done yet**: a section per package with work left, and what spans packages. **Only what is not done stands here.** A done stage is deleted, and its result goes into the document of its kind. A package with nothing left to do has no section ("Document naming" in [`SPEC-documents.md`](SPEC-documents.md)). Each section counts its stages from 1.

## ksai

This section plans ksai running ksagent's model itself, so that no outside program is needed. **What is left is speed.** Which models ksai runs today, and what it holds, is in [ksai](../lib/ksai/README.md), and its decisions are in [`lib/ksai/docs/DESIGN-learning.md`](../lib/ksai/docs/DESIGN-learning.md).

**The reference for every stage is llama.cpp, run on the same GGUF file.** ksai's answers must match its answers. The server is a ksai program of its own, so kssrv stays free of models.

How fast ksai runs today beside llama.cpp is in [`lib/ksai/benches/README.md`](../lib/ksai/benches/README.md).

| | What is left | What it gives the user | What marks it as done |
| :-- | :-- | :-- | :-- |
| stage 1 | **The graphics card.** Everything runs on the CPU. The user's card is an NVIDIA one with 6 GB. Its kernels can be written for CUDA (NVIDIA only) or Vulkan (any vendor, as the user's llama.cpp build uses) | Answers at the speed of a chat | The user's choice between CUDA and Vulkan first, then Qwen3-4B-Instruct-2507 on the card with the same tokens. This is by far the largest stage |

## std

This section holds a candidate that waits for its need. **It starts only when its trigger is met**; until then it costs nothing.

**A stale reference reads a new occupant silently.** A program keeps a pointer or a slot number to an object, the object is freed, and a new one takes its place. The old reference then reaches the new object, with no error. Two places meet this today:

* **kssrv's connection table guards against it by hand.** A slot can go to a new connection once its client hangs up. So each connection carries a `serial` (`open_serial` in `kssrv/conn.kspl`), and the loop accepts new connections last in each wakeup.
* **ksos's objects made on the heap are open to it.** `Task.create_dyn` and the `init_dyn` of `Sem`, `Mutex`, `Event` and `Queue` return a pointer, and the heap can give the same address to the next one. A pointer kept past `delete_dyn` then reaches the new task. No code here keeps one, so nothing fails today.

| | What is left | What it gives the user | What marks it as done |
| :-- | :-- | :-- | :-- |
| stage 1 | **A pool that hands out generational handles.** A handle holds a slot and a generation, and freeing a slot raises its generation. A lookup through an old handle then gives none. A fixed capacity allocates nothing, for ksos | A stale reference is refused in a release build too, at one comparison per lookup | **Its trigger first**: a second real need beside kssrv's, such as firmware on ksos that deletes objects at run time and keeps references to them. Then the pool in std with its tests, and kssrv's `serial` replaced by it |
