#!/usr/bin/env python3
"""Manual SEC EDGAR original-byte archive. No scheduling. Python 3 standard library."""
import argparse, datetime as dt, hashlib, json, os, pathlib, tempfile, time
import urllib.request, urllib.parse, urllib.error
import xml.etree.ElementTree as ET

ROOT=pathlib.Path(__file__).resolve().parents[1]
MANIFEST=ROOT/"sources/sec-13f/manifest.json"

def digest(b):
    return hashlib.sha256(b).hexdigest()

def fetch(url, agent):
    parsed=urllib.parse.urlparse(url)
    if parsed.scheme!="https" or parsed.hostname!="www.sec.gov" or not parsed.path.startswith("/Archives/edgar/data/"):
        raise ValueError("Unexpected SEC URL")
    for attempt in range(3):
        try:
            request=urllib.request.Request(url,headers={"User-Agent":agent,"Accept-Encoding":"identity"})
            with urllib.request.urlopen(request,timeout=60) as r:
                final=urllib.parse.urlparse(r.geturl())
                if final.scheme!="https" or final.hostname!="www.sec.gov":
                    raise ValueError("Unexpected redirect")
                body=r.read(20_000_001)
                if len(body)>20_000_000 or not body:
                    raise ValueError("Invalid response size")
                return body
        except urllib.error.HTTPError as e:
            if e.code not in (429,500,502,503,504) or attempt==2:
                raise
            time.sleep(10*(attempt+1))
        finally:
            time.sleep(0.5)
    raise RuntimeError("Download failed")

def save_exact(path, body):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists():
        if path.read_bytes()!=body:
            raise ValueError(f"Existing archive differs; preserve it and investigate: {path}")
        return
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(body)
        tmp=pathlib.Path(f.name)
    try:
        os.replace(tmp,path)
    finally:
        if tmp.exists(): tmp.unlink()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--user-agent",required=True,help="Real name/organization and contact email as SEC requests")
    parser.add_argument("--manager",action="append",help="Optional manifest slug, repeatable")
    args=parser.parse_args()
    if "@" not in args.user_agent:
        parser.error("Provide a real contact email in the SEC user agent")
    records=json.loads(MANIFEST.read_text())["records"]
    if args.manager:
        unknown=set(args.manager)-{r["slug"] for r in records}
        if unknown: parser.error("Unknown manager: "+str(unknown))
    failed=0
    for r in records:
        if args.manager and r["slug"] not in args.manager: continue
        dst=ROOT/"sources/sec-13f/raw"/r["report_date"]/r["slug"]/r["accession"]
        try:
            result=[]
            for key in ("index_url","cover_xml","information_xml","complete_submission"):
                url=r[key]
                body=fetch(url,args.user_agent)
                if key in ("cover_xml","information_xml"):
                    element=ET.fromstring(body)
                    expected="informationTable" if key=="information_xml" else "edgarSubmission"
                    if element.tag.split("}")[-1]!=expected:
                        raise ValueError("Unexpected XML root: "+element.tag)
                if key=="complete_submission" and r["accession"].encode() not in body:
                    raise ValueError("Submission accession not found")
                name=urllib.parse.urlparse(url).path.split("/")[-1]
                save_exact(dst/name,body)
                result.append({"kind":key,"url":url,"filename":name,"bytes":len(body),"sha256":digest(body),
                               "downloaded_at_utc":dt.datetime.now(dt.timezone.utc).isoformat(),
                               "listed_bytes":r["information_bytes_listed"] if key=="information_xml" else None})
            meta={**r,"files":result,"status":"downloaded","note":"Byte length compared to index listing; discrepancies require review."}
            meta["size_mismatch"]=any(x["listed_bytes"] is not None and x["listed_bytes"]!=x["bytes"] for x in result)
            path=dst/"download-metadata.json"
            if not path.exists():
                save_exact(path,(json.dumps(meta,indent=2,ensure_ascii=False)+"\n").encode())
            else:
                prior=json.loads(path.read_text())
                if [x["sha256"] for x in prior["files"]]!=[x["sha256"] for x in result]:
                    raise ValueError("Archived metadata digest mismatch")
            if meta["size_mismatch"]:
                failed+=1
                print("REVIEW SIZE",r["slug"],r["accession"])
            else:
                print("OK",r["slug"],r["accession"])
        except Exception as e:
            failed+=1
            print("FAILED",r["slug"],r["accession"],str(e))
    raise SystemExit(1 if failed else 0)

if __name__=="__main__":
    main()
