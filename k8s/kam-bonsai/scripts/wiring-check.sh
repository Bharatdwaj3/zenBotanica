#!/usr/bin/env bash
# Read-only wiring audit for the kam-bonsai namespace. Prints names only, never values.
NS=${NS:-kam-bonsai}
NS="$NS" python3 - <<'PY'
import json,os,subprocess
NS=os.environ["NS"]
def k(*a): return json.loads(subprocess.check_output(["kubectl","-n",NS,"get",*a,"-o","json"]))
sec={i["metadata"]["name"] for i in k("secret")["items"]}
cm ={i["metadata"]["name"] for i in k("configmap")["items"]}
svc={i["metadata"]["name"]:i for i in k("svc")["items"]}
ready=set()
for sl in k("endpointslices")["items"]:
    n=sl["metadata"].get("labels",{}).get("kubernetes.io/service-name")
    if any(e.get("conditions",{}).get("ready",True) for e in sl.get("endpoints",[]) or []): ready.add(n)
bad=0
def miss(kind,who,name):
    global bad; bad+=1; print(f"MISSING {kind}: {name}  (used by {who})")
for p in k("pod")["items"]:
    who=p["metadata"]["name"]; s=p["spec"]
    for v in s.get("volumes",[]):
        if "secret" in v and not v["secret"].get("optional") and v["secret"]["secretName"] not in sec: miss("secret",who,v["secret"]["secretName"])
        if "configMap" in v and not v["configMap"].get("optional") and v["configMap"]["name"] not in cm: miss("configmap",who,v["configMap"]["name"])
    for ips in s.get("imagePullSecrets",[]):
        if ips["name"] not in sec: miss("pullsecret",who,ips["name"])
    for c in s["containers"]:
        for e in c.get("env",[]):
            vf=e.get("valueFrom",{})
            if "secretKeyRef" in vf and not vf["secretKeyRef"].get("optional") and vf["secretKeyRef"]["name"] not in sec: miss("secret",who,vf["secretKeyRef"]["name"])
            if "configMapKeyRef" in vf and not vf["configMapKeyRef"].get("optional") and vf["configMapKeyRef"]["name"] not in cm: miss("configmap",who,vf["configMapKeyRef"]["name"])
        for ef in c.get("envFrom",[]):
            if "secretRef" in ef and not ef["secretRef"].get("optional") and ef["secretRef"]["name"] not in sec: miss("secret",who,ef["secretRef"]["name"])
            if "configMapRef" in ef and not ef["configMapRef"].get("optional") and ef["configMapRef"]["name"] not in cm: miss("configmap",who,ef["configMapRef"]["name"])
for n,s in svc.items():
    if s["spec"].get("selector") and n not in ready: bad+=1; print(f"NO ENDPOINTS: service {n}")
for ing in k("ingress")["items"]:
    for r in ing["spec"].get("rules",[]):
        for pth in r.get("http",{}).get("paths",[]):
            b=pth["backend"].get("service",{}).get("name")
            if b not in svc: bad+=1; print(f"DANGLING INGRESS: {ing['metadata']['name']} {r.get('host','')}{pth.get('path','')} -> {b}")
print("wiring problems:",bad)
PY
echo "--- Tilt resources not ok:"
tilt get uiresource -o json 2>/dev/null | python3 -c '
import sys,json
for i in json.load(sys.stdin)["items"]:
    s=i.get("status",{}); r=s.get("runtimeStatus"); u=s.get("updateStatus")
    if r not in ("ok","not_applicable") or u not in ("ok","none","not_applicable"): print(" ",i["metadata"]["name"],"runtime="+str(r),"update="+str(u))'
echo "--- ingress hosts:"
kubectl get ingress -n "$NS" -o 'custom-columns=NAME:.metadata.name,HOSTS:.spec.rules[*].host' --no-headers
