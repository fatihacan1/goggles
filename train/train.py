"""Fine-tunes RF-DETR Nano (Apache-2.0) on the screen dataset. Usage: python train/train.py <dataset dir> <out dir> [epochs]"""
import os, sys
from rfdetr import RFDETRNano

def main():
    data, out = sys.argv[1], sys.argv[2]
    epochs = int(sys.argv[3]) if len(sys.argv) > 3 else 20
    res = int(sys.argv[4]) if len(sys.argv) > 4 else 640
    bs = int(sys.argv[5]) if len(sys.argv) > 5 else 4
    init = sys.argv[6] if len(sys.argv) > 6 else None
    model = RFDETRNano(pretrain_weights=init) if init else RFDETRNano()
    model.train(dataset_dir=data, output_dir=out, epochs=epochs, batch_size=bs, grad_accum_steps=16 // bs, lr=1e-4, resolution=res,
                **({'lr_scheduler': os.environ['LR']} if os.environ.get('LR') else {}))  # LR=cosine: the steps get smaller to the end

if __name__ == '__main__':
    main()
