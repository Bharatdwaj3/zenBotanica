#!/usr/bin/env bash
# nam-bonsai wiring check (static, read-only): Service -> workload -> port map, probes, ingress backends,
# configmap upstreams, env URLs, and where the copied secrets point. Prints no secret values
# (key names and URL hostnames only). Exit 1 when it finds a problem.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
N=k8s/nam-bonsai
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
kubectl kustomize $N > $T/r.yaml || { echo "render failed"; exit 1; }

python3 - $T/r.yaml $T/svcs.txt <<'PY'
import sys,yaml,re
docs=[d for d in yaml.safe_load_all(open(sys.argv[1])) if d]
by=lambda k:[d for d in docs if d.get("kind")==k]
svcs=by("Service"); cm={d["metadata"]["name"]:d for d in by("ConfigMap")}
wl=[d for d in docs if d.get("kind") in ("Rollout","StatefulSet","Deployment","CronJob")]
def tpl(d):
    s=d["spec"]
    if d["kind"]=="CronJob": s=s["jobTemplate"]["spec"]
    return s["template"]
conts=lambda d: tpl(d)["spec"].get("containers",[])
labels=lambda d: (tpl(d).get("metadata") or {}).get("labels") or {}
mask=lambda v: re.sub(r"//[^/@]*@","//***@",str(v))
bad=0
print("== 1. services -> workloads -> ports")
sv={}
for s in sorted(svcs,key=lambda x:x["metadata"]["name"]):
    n=s["metadata"]["name"]; sp=s["spec"]; sel=sp.get("selector") or {}; sv[n]=sp
    m=[w for w in wl if sel and all(labels(w).get(k)==v for k,v in sel.items())]
    cp=set()
    for w in m:
        for c in conts(w):
            for p in c.get("ports",[]) or []: cp.add(p["containerPort"]); cp.add(p.get("name"))
    pr=[]
    if not m: pr.append("selects no workload")
    for p in sp.get("ports",[]):
        t=p.get("targetPort",p["port"])
        if m and cp and t not in cp: pr.append("targetPort %s not a container port"%t)
    ports=",".join("%s>%s%s"%(p["port"],p.get("targetPort",p["port"]),"/np%s"%p["nodePort"] if p.get("nodePort") else "") for p in sp.get("ports",[]))
    print("  %-30s %-10s %-20s -> %-22s %s"%(n,sp.get("type","ClusterIP"),ports,",".join(w["metadata"]["name"] for w in m) or "-","PROBLEM: "+"; ".join(pr) if pr else "ok"))
    bad+=bool(pr)
print("== 2. workloads: image, container ports, probes, secrets (names only)")
for w in sorted(wl,key=lambda x:x["metadata"]["name"]):
    for c in conts(w):
        decl=set(); pb=[]; flag=""
        for p in c.get("ports",[]) or []: decl.add(p["containerPort"]); decl.add(p.get("name"))
        for k in ("readinessProbe","livenessProbe","startupProbe"):
            x=c.get(k)
            if x:
                for kind in ("httpGet","tcpSocket"):
                    if kind in x:
                        port=x[kind].get("port"); pb.append("%s:%s"%(k[0],port))
                        if decl and port not in decl: flag="  PROBLEM: probe port %s not declared"%port; bad+=1
        sec=set(e["secretRef"]["name"] for e in c.get("envFrom",[]) or [] if "secretRef" in e)
        sec|=set(e["valueFrom"]["secretKeyRef"]["name"] for e in c.get("env",[]) or [] if "secretKeyRef" in e.get("valueFrom",{}))
        print("  %-26s %-46s ports=%s probes=%s secrets=%s%s"%(w["metadata"]["name"],c.get("image","?")[-46:],sorted(p for p in decl if isinstance(p,int)),pb,sorted(sec),flag))
print("== 3. literal env values that look like hosts or URLs (userinfo masked)")
for w in wl:
    for c in conts(w):
        for e in c.get("env",[]) or []:
            v=e.get("value")
            if v and re.search(r"://|\.svc|-db|mailhog|:\d{4}",str(v)): print("  %-24s %s=%s"%(w["metadata"]["name"],e["name"],mask(v)))
print("== 4. ingress backends")
for i in by("Ingress"):
    for r in i["spec"].get("rules",[]):
        for p in r["http"]["paths"]:
            b=p["backend"]["service"]; n=b["name"]; pn=b["port"].get("number")
            ok=n in sv and any(x["port"]==pn for x in sv[n].get("ports",[]))
            print("  %s%s -> %s:%s %s"%(r.get("host",""),p["path"],n,pn,"ok" if ok else "PROBLEM: service or port missing")); bad+=(not ok)
print("== 5. configmap upstreams (nginx)")
for n,d in cm.items():
    for k,v in (d.get("data") or {}).items():
        for l in str(v).splitlines():
            if re.search(r"proxy_pass|reverse_proxy|upstream|^\s*server\s+\S+:\d+",l): print("  %s/%s: %s"%(n,k,l.strip()[:110]))
print("== 6. mounted configmaps / claims exist?")
claims={d["metadata"]["name"] for d in by("PersistentVolumeClaim")}
for w in wl:
    for v in tpl(w)["spec"].get("volumes",[]) or []:
        if "configMap" in v and v["configMap"]["name"] not in cm: print("  PROBLEM %s mounts missing configmap %s"%(w["metadata"]["name"],v["configMap"]["name"])); bad+=1
        if "persistentVolumeClaim" in v and v["persistentVolumeClaim"]["claimName"] not in claims: print("  PROBLEM %s uses claim %s not in this render"%(w["metadata"]["name"],v["persistentVolumeClaim"]["claimName"])); bad+=1
print("  checked")
open(sys.argv[2],"w").write("\n".join(sv))
print("static wiring problems: %d"%bad)
sys.exit(1 if bad else 0)
PY
RC=$?

cat > $T/sec.py <<'PY2'
import sys,json,base64,re
from urllib.parse import urlparse
svcs=set(open(sys.argv[1]).read().split())
d=json.load(sys.stdin)
vals={}
for k,v in (d.get("data") or {}).items():
    try: vals[k]=base64.b64decode(v).decode("utf-8","replace")
    except Exception: vals[k]=""
vals.update(d.get("stringData") or {})
def flag(host,raw):
    if "kam-" in raw: return "<-- mentions kam-"
    if ".svc" in host: return "" if host.split(".")[1]=="nam-bonsai" else "<-- other namespace"
    if host in ("localhost","127.0.0.1"): return "(local, outside the cluster)"
    if "." in host: return "(external)"
    return "" if host in svcs else "<-- no such Service in nam-bonsai"
bad=0; n_url=0; rows=[]
for k,v in sorted(vals.items()):
    if not isinstance(v,str): continue
    if re.match(r"^[A-Za-z][A-Za-z0-9+.-]*://",v):
        u=urlparse(v); h=u.hostname or ""; f=flag(h,v); n_url+=1
        if k.upper().endswith("ORIGIN") and not f.startswith("<-- mentions"): f="(CORS origin; not used for same-origin /api calls)"
        rows.append("     %-26s %s://%s:%s %s"%(k,u.scheme,h,u.port or "-",f)); bad+=f.startswith("<--")
    elif "HOST" in k.upper():
        f=flag(v,v); rows.append("     %-26s host %s %s"%(k,v,f)); bad+=f.startswith("<--")
    elif "kam-" in v:
        rows.append("     %-26s (non-URL value mentions kam-)"%k); bad+=1
print("     %d keys, %d url-valued"%(len(vals),n_url))
print("\n".join(rows))
sys.exit(1 if bad else 0)
PY2
echo "== 7. copied secrets: URL hosts checked against the nam-bonsai Services (key names and hosts only)"
for s in gardeners grove marketplace tending visitor-services; do
  echo "  -- $s-secrets"
  sops -d --output-type json k8s/nam-bonsai/secrets-src/$s-secrets.sops.yaml | python3 $T/sec.py $T/svcs.txt || RC=1
done
[ $RC -eq 0 ] && echo "RESULT: no wiring problems found" || echo "RESULT: problems found (see PROBLEM and <-- lines)"
exit $RC
