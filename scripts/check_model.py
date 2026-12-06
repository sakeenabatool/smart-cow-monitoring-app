"""Run the four reference vectors through assets/daily_model.tflite and check the labels.

Also checks that assets/ and public/ hold byte-identical copies of the model.
Uses ai-edge-litert (LiteRT) if installed, else tflite-runtime, else TensorFlow's interpreter.
Exit code 1 on any failure. Usage: python scripts/check_model.py
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
NATIVE_MODEL = ROOT / "assets" / "daily_model.tflite"
WEB_MODEL = ROOT / "public" / "daily_model.tflite"
VECTORS = ROOT / "test-data" / "model_reference_vectors.json"

try:  # LiteRT: the current TFLite interpreter package (small, used in CI)
    from ai_edge_litert.interpreter import Interpreter  # type: ignore
    RUNTIME = "ai-edge-litert"
except ImportError:
    try:
        from tflite_runtime.interpreter import Interpreter  # type: ignore
        RUNTIME = "tflite-runtime"
    except ImportError:  # full TensorFlow (older versions)
        import tensorflow as tf  # type: ignore
        Interpreter = tf.lite.Interpreter
        RUNTIME = f"tensorflow {tf.__version__}"


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main() -> int:
    failures = []

    a, b = NATIVE_MODEL.read_bytes(), WEB_MODEL.read_bytes()
    if a == b:
        print(f"PASS  models identical ({len(a)} bytes, sha256 {sha256(NATIVE_MODEL)[:16]}...)")
    else:
        failures.append("assets/ and public/ models differ")
        print(f"FAIL  assets/daily_model.tflite ({sha256(NATIVE_MODEL)[:16]}...) != public/daily_model.tflite ({sha256(WEB_MODEL)[:16]}...)")

    ref = json.loads(VECTORS.read_text(encoding="utf-8"))
    classes, tol = ref["classes"], ref["tolerance"]

    interp = Interpreter(model_path=str(NATIVE_MODEL))
    interp.allocate_tensors()
    inp, out = interp.get_input_details()[0], interp.get_output_details()[0]
    print(f"model: input {inp['shape'].tolist()} {inp['dtype'].__name__}, output {out['shape'].tolist()}, runtime {RUNTIME}")
    if inp["shape"][-1] != len(ref["features"]) or out["shape"][-1] != len(classes):
        failures.append("model shape does not match the 11 features / 4 classes")

    for v in ref["vectors"]:
        x = np.array([v["x"]], dtype=np.float32)
        interp.set_tensor(inp["index"], x)
        interp.invoke()
        probs = interp.get_tensor(out["index"])[0].astype(float)
        label = classes[int(np.argmax(probs))]
        diff = float(np.max(np.abs(probs - np.array(v["expected"]))))
        ok = label == v["label"] and diff <= tol
        print(f"{'PASS' if ok else 'FAIL'}  {v['name']:<8} -> {label:<16} probs={np.round(probs, 3).tolist()} max_abs_diff={diff:.4f}")
        if not ok:
            failures.append(f"{v['name']}: got {label}, max diff {diff:.4f}")

    if failures:
        print("\n" + "\n".join(f"- {f}" for f in failures), file=sys.stderr)
        return 1
    print(f"\nAll {len(ref['vectors'])} reference vectors passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
