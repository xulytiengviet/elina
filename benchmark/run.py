"""Use the pinned official harness with an in-process registry extension.
Never publish private-hyps; use scorer-generated error counts instead."""
import argparse, hashlib, json, os, pathlib, platform, subprocess, sys, tempfile, time
ROOT=pathlib.Path(__file__).resolve().parents[1]
BENCH=ROOT/"external"/"benchmark"
sys.path.insert(0,str(BENCH))
from vi_asr_bench.adapters import REGISTRY, Entry
from vi_asr_bench.adapters.base import Adapter
from vi_asr_bench.suite import load_suite
from vi_asr_bench.hyps_io import load_scores
MODEL="elina-vibeasr-i2s-v0.1"
def digest(p):
    with open(p,"rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
class Elina(Adapter):
    model_id=MODEL
    supports_streaming=False
    batch_seconds=30
    def transcribe_waveforms(self,waveforms,sample_rate=16000,streaming_chunk_s=None):
        self.check_request(sample_rate,streaming_chunk_s)
        import soundfile as sf
        result=[]
        with tempfile.TemporaryDirectory() as d:
            wav=pathlib.Path(d)/"input.wav"
            for wave in waveforms:
                sf.write(wav,wave,sample_rate,subtype="PCM_16")
                start=time.monotonic()
                proc=subprocess.run([os.environ["ELINA_ASR_BIN"],"--vae-model",os.environ["ELINA_VAE"],"--lm-model",os.environ["ELINA_LM"],"--audio",str(wav),"-t",os.environ["ELINA_THREADS"],"--prompt-format","text","--greedy","--max-tokens","4096"],capture_output=True,timeout=1800,check=True)
                err=proc.stderr.decode("utf-8",errors="replace")
                if "Error:" in err or "Timing Summary" not in err:
                    raise RuntimeError("backend inference failed: "+err[-2000:])
                result.append(proc.stdout.decode("utf-8",errors="strict").strip())
                with open(os.environ["ELINA_TIMING"],"a",encoding="utf-8") as f:
                    f.write(json.dumps({"seconds":len(wave)/sample_rate,"wall_seconds":time.monotonic()-start})+"\n")
        return result
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--suite",choices=["vi-asr-dev","vi-asr"],default="vi-asr-dev")
    p.add_argument("--bin",required=True,type=pathlib.Path)
    p.add_argument("--vae",required=True,type=pathlib.Path)
    p.add_argument("--lm",required=True,type=pathlib.Path)
    p.add_argument("--threads",type=int,default=4)
    p.add_argument("--root",required=True,type=pathlib.Path)
    p.add_argument("--results",required=True,type=pathlib.Path)
    p.add_argument("--allow-test",action="store_true")
    a=p.parse_args()
    if a.threads<1 or (a.suite=="vi-asr" and not a.allow_test):p.error("test requires frozen dev selection and --allow-test")
    if sys.version_info<(3,11):p.error("Python >=3.11 required")
    pin=json.loads((ROOT/"upstream.lock.json").read_text())["benchmark"]["commit"]
    actual=subprocess.check_output(["git","-C",str(BENCH),"rev-parse","HEAD"],text=True).strip()
    if actual!=pin:raise RuntimeError("benchmark checkout mismatch")
    subprocess.run([sys.executable,str(BENCH/"scripts/compute_frozen_hash.py"),"--check"],cwd=BENCH,check=True)
    root=a.root.resolve(); results=a.results.resolve(); results.mkdir(parents=True,exist_ok=True)
    suite=load_suite(a.suite)
    for name in suite.sets:suite.load_manifest(name,root)
    config={"suite":a.suite,"model":MODEL,"benchmark":pin,"platform":platform.platform(),"threads":a.threads,"greedy":True,"inputs":{k:{"path":str(v.resolve()),"sha256":digest(v)} for k,v in {"bin":a.bin,"vae":a.vae,"lm":a.lm}.items()},"python":sys.version,"packages":subprocess.check_output([sys.executable,"-m","pip","freeze"],text=True)}
    manifest=results/"elina-run.json"
    if manifest.exists() and json.loads(manifest.read_text())!=config:raise RuntimeError("resume configuration differs; use new output directory")
    manifest.write_text(json.dumps(config,indent=2),encoding="utf-8")
    os.environ.update(ELINA_ASR_BIN=str(a.bin.resolve()),ELINA_VAE=str(a.vae.resolve()),ELINA_LM=str(a.lm.resolve()),ELINA_THREADS=str(a.threads),ELINA_TIMING=str(results/"timing.jsonl"))
    REGISTRY[MODEL]=Entry("__main__:Elina","elina")
    from vi_asr_bench.run_model import main as run
    rc=run(["--model",MODEL,"--suite",a.suite,"--root",str(root),"--results",str(results)])
    if rc:raise SystemExit(rc)
    scores=load_scores(suite,MODEL,"offline",results,root)
    if set(scores)!=set(suite.sets):raise RuntimeError("incomplete suite: no acceptance")
    # Merge published baseline results into a separate output directory for official table.
    import shutil
    if a.suite=="vi-asr":
        for kind in ("hyps","errors"):
            shutil.copytree(BENCH/"results"/kind,results/kind,dirs_exist_ok=True)
        cmd=[sys.executable,str(BENCH/"scripts/build_tables.py"),"--suite",a.suite,"--root",str(root),"--results",str(results),"--out",str(results/"leaderboard.md")]
    else:
        cmd=[sys.executable,str(BENCH/"eval.py"),"--suite",a.suite,"--root",str(root),"--results",str(results),"--rescore-only"]
    subprocess.run(cmd,cwd=BENCH,check=True)
if __name__=="__main__":main()
