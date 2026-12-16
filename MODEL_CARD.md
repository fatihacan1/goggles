---
license: other
license_name: polyform-noncommercial-1.0.0
license_link: https://polyformproject.org/licenses/noncommercial/1.0.0/
library_name: onnxruntime
pipeline_tag: object-detection
tags:
  - onnx
  - rf-detr
  - gui
  - computer-use
  - object-detection
  - screen-understanding
---

# goggles

A small model that finds the clickable things on any screen — buttons, icons, links, fields and toggles — and
returns a box and a type for each. It is meant for computer-use agents working on apps that do not expose their own
controls (3D editors, game engines, image editors, games), where sending the whole screen to a large vision model
on every step is slow and costly. goggles answers in a fraction of a second on a home GPU, offline and for free.
It finds *where* things are, not *what* they say — pair it with OCR for labels.

Code and training pipeline: https://github.com/fatihacan1/goggles

## This is an early, modest model

goggles was trained on a single home GPU with a modest mix of public and generated data. It is not a
state-of-the-art detector. It was built to give the Bellyflop computer-use feature a fast, offline way to locate
on-screen controls, and it is good enough to help there. It will keep improving.

## What's here

- `goggles-r6.onnx` — the model, ONNX fp32, ~109 MB. Input `1x3x384x384` float32; 5 classes
  (`button`, `icon`, `link`, `input`, `toggle`). Runs on GPU (CUDA) or CPU via onnxruntime; no PyTorch needed.

## Scores (on real apps the model never saw)

| Test | Metric | Score |
|---|---|---|
| ScreenSpot-Pro (professional apps) | recall @0.25 | 85% |
| ScreenSpot-Pro | recall @0.3 | 79% |
| Windows desktop apps | F1 | ~80% |

## Use

```python
import onnxruntime as ort
sess = ort.InferenceSession("goggles-r6.onnx",
                            providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
# Feed overlapping tiles of the screen, each resized to 384x384, as 1x3x384x384 float32.
# See tiles.py in the GitHub repo for the tiling and box-merging.
```

On an NVIDIA GPU a tile takes a fraction of a second; on CPU about 0.13 s, so a full screen is ~1 s.

## Training data and privacy

Trained only on public datasets (web pages labelled from their own DOM, OS-Atlas desktop screenshots, both
Apache-2.0) and procedurally generated desktop-like screens. **No personal data** is in the weights; the raw
training screens, checkpoints and logs stay on the machine that made them.

## License

The model is released under the
[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/).
goggles is built on [RF-DETR](https://github.com/roboflow/rf-detr) by Roboflow (Apache-2.0).
