"""Checkout pinned sources; never change upstream scorer or kernels."""
import argparse, json, pathlib, subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
def run(*args):
    subprocess.run([str(a) for a in args],check=True)
def main():
    p=argparse.ArgumentParser()
    p.add_argument("component",choices=["bitnet","vibeasr","benchmark"])
    a=p.parse_args()
    spec=json.loads((ROOT/"upstream.lock.json").read_text())[a.component]
    dest=ROOT/"external"/a.component
    dest.parent.mkdir(exist_ok=True)
    if not dest.exists():
        run("git","clone","--no-checkout",spec["url"],dest)
    if subprocess.check_output(["git","-C",str(dest),"remote","get-url","origin"],text=True).strip()!=spec["url"]:
        raise RuntimeError("unexpected remote")
    run("git","-C",dest,"checkout","--detach",spec["commit"])
    run("git","-C",dest,"submodule","update","--init","--recursive")
if __name__=="__main__":main()
