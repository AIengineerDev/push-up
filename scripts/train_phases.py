"""Local movement phase classifier. One exercise per model. Never deploy automatically."""
import argparse, csv, hashlib, os
from pathlib import Path
import cv2
import numpy as np

def vector(frame):
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    image = cv2.resize(gray, (96, 96), interpolation=cv2.INTER_AREA)
    return cv2.HOGDescriptor((96,96),(32,32),(16,16),(16,16),9).compute(image).ravel()

def dataset(manifest):
    root = manifest.resolve().parent
    samples = {'train': [], 'test': []}
    used = {}
    seen = set()
    with manifest.open() as file:
        for row in csv.DictReader(file):
            path = (root / row['clip']).resolve()
            if path.parent != root or path.suffix not in ('.webm','.mp4'):
                raise ValueError('Expected a local video file beside the annotations')
            split = row['split']
            digest = hashlib.sha256(path.read_bytes()).digest()
            if used.setdefault(digest, split) != split:
                raise ValueError('Training and test clips overlap')
            phase = {'start':0,'lift':1}[row['phase']]
            first, last = int(row['first']), int(row['last'])
            if not 0 <= first <= last < 500:
                raise ValueError('Invalid annotated range')
            video = cv2.VideoCapture(str(path))
            try:
                for n in range(last+1):
                    ok, frame = video.read()
                    if not ok: raise ValueError('Clip ended before the labelled range')
                    if n < first: continue
                    if (digest,n) in seen: raise ValueError('Repeated frame')
                    seen.add((digest,n))
                    samples[split].append((vector(frame),phase))
            finally:
                video.release()
    for split, data in samples.items():
        if {label for _,label in data} != {0,1}:
            raise ValueError('Label both phases in '+split)
    return [(np.array([v for v,_ in samples[s]],np.float32),
             np.array([l for _,l in samples[s]],np.int32)) for s in ('train','test')]

if __name__ == '__main__':
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('exercise', choices=['deadbug','hydrant','kickback'])
    args = parser.parse_args()
    (x,y),(test,actual) = dataset(args.manifest)
    model = cv2.ml.SVM_create()
    model.setType(cv2.ml.SVM_C_SVC)
    model.setKernel(cv2.ml.SVM_LINEAR)
    model.setC(1)
    model.train(x, cv2.ml.ROW_SAMPLE, y)
    predicted = model.predict(test)[1].ravel()
    print('Held-out phase confusion matrix (rows actual, columns predicted; start, lift)')
    print(np.histogram2d(actual,predicted,bins=[[-.5,.5,1.5]]*2)[0].astype(int))
    model.save(str(args.manifest.parent / (args.exercise+'-candidate.xml')))
