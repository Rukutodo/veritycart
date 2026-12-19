"""Run: python -m tests.golden"""
from app.engine.golden import MANIPULATIVE, ORDINARY, evaluate, flagged

if __name__ == "__main__":
    print(evaluate())
    print("FALSE POSITIVES:", [t for t in ORDINARY if flagged(t)])
    print("MISSED:", [t for t in MANIPULATIVE if not flagged(t)])
