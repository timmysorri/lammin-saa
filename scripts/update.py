"""Refresh daily FMI observations, preserving previously downloaded non-missing values."""
import datetime as dt
import json
import math
from pathlib import Path
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo
import argparse

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "site/data/observations.json"
START = dt.date(2026,1,1)
FIELDS = {"rrday":"rain","tday":"mean","snow":"snow","tmin":"min","tmax":"max"}

def fetch(start,end):
    query = dict(service="WFS",version="2.0.0",request="getFeature",
        storedquery_id="fmi::observations::weather::daily::multipointcoverage",
        fmisid="101154",starttime=start.isoformat()+"T00:00:00Z",
        endtime=end.isoformat()+"T23:59:59Z")
    url="https://opendata.fmi.fi/wfs?"+urllib.parse.urlencode(query)
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"Lammin-saahistoria/1.0 (github.com/timmysorri/lammin-saa)"})
            with urllib.request.urlopen(req,timeout=45) as response:
                root=ET.fromstring(response.read())
            name=lambda e:e.tag.rsplit("}",1)[-1]
            fields=[e.attrib["name"] for e in root.iter() if name(e)=="field"]
            positions=next((e.text.split() for e in root.iter() if name(e)=="positions" and e.text),None)
            values=next((e.text.split() for e in root.iter() if name(e)=="doubleOrNilReasonTupleList" and e.text),None)
            if positions is None or values is None:
                details=" ".join(" ".join(e.itertext()).strip() for e in root.iter() if name(e)=="ExceptionText")
                raise ValueError(f"FMI response missing observation data ({name(root)}): {details[:300] or 'no exception details'}")
            if not set(FIELDS).issubset(fields) or len(positions)%3 or len(values)!=len(positions)//3*len(fields):
                raise ValueError("Unexpected FMI response dimensions")
            out={}
            for i in range(len(positions)//3):
                date=dt.datetime.fromtimestamp(float(positions[i*3+2]),dt.timezone.utc).date()
                if not start<=date<=end: raise ValueError("Unexpected date "+str(date))
                row=out.setdefault(date.isoformat(),{v:None for v in FIELDS.values()})
                for f,k in FIELDS.items():
                    value=float(values[i*len(fields)+fields.index(f)])
                    if math.isfinite(value):
                        if row[k] is not None and row[k]!=value:raise ValueError("Conflicting observations")
                        row[k]=value
            return out
        except Exception as exc:
            if attempt==2:raise
            print(f"Retry {attempt+1}: {type(exc).__name__}: {exc}",flush=True)
            time.sleep(15*(attempt+1))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--through",type=dt.date.fromisoformat,help="Explicit last date for reproducible testing")
    args=parser.parse_args()
    today=dt.datetime.now(ZoneInfo("Europe/Helsinki")).date()
    yesterday=args.through or today-dt.timedelta(days=1)
    if yesterday<START:return
    data=json.loads(FILE.read_text())
    records=data["observations"]
    # Revisit last 14 days for late observations/corrections. Also catch up missed days.
    last=max((dt.date.fromisoformat(k) for k,v in records.items() if v["mean"] is not None),default=START)
    start=max(START,min(last+dt.timedelta(days=1),yesterday-dt.timedelta(days=13)))
    cursor=start
    while cursor<=yesterday:
        end=min(cursor+dt.timedelta(days=30),yesterday)
        fresh=fetch(cursor,end)
        for day,row in fresh.items():
            previous=records.setdefault(day,{k:None for k in FIELDS.values()})
            for k,v in row.items():
                if v is not None:previous[k]=v
        cursor=end+dt.timedelta(days=1)
    data["last_checked"]=(yesterday+dt.timedelta(days=1)).isoformat() if args.through else today.isoformat()
    FILE.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"),sort_keys=True,allow_nan=False)+"\n")
    print("Latest observed:",max((k for k,v in records.items() if v["mean"] is not None),default="none"))
    if records.get(yesterday.isoformat(),{}).get("mean") is None:
        print("::warning::Yesterday's daily mean is not available yet")

if __name__=="__main__":main()
