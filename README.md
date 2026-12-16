<p align="center"><img src="assets/logo.png" width="160" alt="goggles"></p>

<h1 align="center">goggles</h1>

<p align="center">A small model that finds the clickable things on any screen: buttons, icons, links, fields and toggles.</p>

goggles looks at a screenshot and returns a box and a type for everything a person could click. It is meant for
computer-use agents working on apps that do not list their own controls, such as 3D editors, game engines, image
editors and games. In those apps an agent would otherwise have to send the whole screen to a large vision model
for every step. goggles answers in a fraction of a second on a home GPU, offline and for free.

It finds where things are, not what they say. Pair it with OCR for the labels, and ask a vision model only about
the odd icon that has no text.

## How it is made

- **Model:** [RF-DETR Nano](https://github.com/roboflow/rf-detr) (Apache-2.0, about 30 M parameters), fine-tuned.
- **Classes:** `button`, `icon`, `link`, `input`, `toggle`.
- **Training data:**
  - Web pages, labelled from the page itself (the DOM knows where every control is).
  - The same pages in dark themes and with inverted colours.
  - Generated screens that look like desktop apps (editors, toolbars full of icons, trees, property panels,
    dialogs), where every box is known exactly.
  - Desktop screenshots from [OS-Atlas](https://huggingface.co/datasets/OS-Copilot/OS-Atlas-data) (Apache-2.0).
- **Scoring:** real Windows apps the model never saw. Windows' own list of controls is the answer key.

Large windows are read whole and in overlapping tiles near their real size, so small icons are not lost.

## Layout

| Folder | What is in it |
|---|---|
| `harvest/` | Collects training screens: web pages (`web.cjs`), generated desktop-like screens (`synth.cjs`) |
| `train/` | Builds the dataset (`to_coco.py`), trains (`train.py`), scores (`eval.py`), tiled reading (`tiles.py`) |
| `watch.ps1` | A live window that shows training progress and accuracy; P pauses training, R resumes it |

Training data, checkpoints and logs (`data/`, `runs/`) stay on the machine that made them.

## Use

```python
from rfdetr import RFDETRNano
from PIL import Image
from tiles import predict

model = RFDETRNano(pretrain_weights="goggles.pth")
boxes, scores, classes = predict(model, Image.open("screen.png"), threshold=0.25)
```

## Status

Work in progress. The weights are not published yet.

## License

The code and the trained weights will be released under the
[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/).
goggles is built on RF-DETR by Roboflow, which is licensed under Apache-2.0; its license and notice are kept with
the weights.
