"""Layer 3: RapidOCR + OpenCV. Extract text with boxes, flag urgency badges, annotate image."""
import cv2
import numpy as np

from . import forensics, ml

_ocr = None


def _get_ocr():
    global _ocr
    if _ocr is None:
        from rapidocr_onnxruntime import RapidOCR
        _ocr = RapidOCR()
    return _ocr


def _is_red_badge(img, box):
    xs = [p[0] for p in box]; ys = [p[1] for p in box]
    x0, x1, y0, y1 = int(min(xs)), int(max(xs)), int(min(ys)), int(max(ys))
    pad = 6
    roi = img[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
    if roi.size == 0:
        return False
    hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
    red = cv2.inRange(hsv, (0, 120, 100), (10, 255, 255)) | cv2.inRange(hsv, (170, 120, 100), (180, 255, 255))
    return red.mean() / 255 > 0.25


def analyze_image(path: str, out_path: str):
    img = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Unreadable image")
    result, _ = _get_ocr()(img)
    findings, lines = [], []
    for box, text, conf in (result or []):
        lines.append((box, text))
        hits = forensics.analyze_text(text)
        hits += ml.analyze_sentences([text], covered=[h["evidence_text"][:60] for h in hits])
        hits = [h for h in hits if h["trigger_type"] != "genuine_deadline"]
        badge = _is_red_badge(img, box)
        for h in hits:
            h["bbox"] = [[int(p[0]), int(p[1])] for p in box]
            h["source_layer"] = "opencv" if badge else h["source_layer"]
            if badge:
                h["confidence"] = min(1.0, h["confidence"] + 0.15)
            findings.append(h)
            pts = np.array(h["bbox"], np.int32)
            cv2.polylines(img, [pts], True, (0, 0, 255), 3)
            cv2.putText(img, h["category"], (pts[0][0], max(12, pts[0][1] - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 255), 2)
    ok, buf = cv2.imencode(".png", img)
    buf.tofile(out_path)
    return findings, "\n".join(t for _, t in lines)
