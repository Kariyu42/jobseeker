"""Which skills do the jobs you can realistically get ask for, and which are you missing?"""
from __future__ import annotations

import re

# canonical name -> aliases (regex fragments, matched as whole words)
VOCAB = {
    "kubernetes": ["kubernetes", "k8s", "eks", "aks", "gke", "openshift"],
    "docker": ["docker", "containers?", "podman"],
    "terraform": ["terraform", "opentofu"],
    "ansible": ["ansible"], "puppet": ["puppet"], "chef": ["chef"], "saltstack": ["saltstack"],
    "helm": ["helm"], "argocd": ["argo ?cd", "argocd"], "flux": ["fluxcd", "flux cd"],
    "aws": ["aws", "amazon web services"], "gcp": ["gcp", "google cloud"], "azure": ["azure"],
    "linux": ["linux", "ubuntu", "debian", "rhel", "centos"],
    "bash": ["bash", "shell scripting"], "python": ["python"], "go": ["golang", "go(?=\\s*(?:lang|,|/|\\)| or| and))"],
    "github actions": ["github actions"], "gitlab ci": ["gitlab ci", "gitlab-ci", "gitlab"], "jenkins": ["jenkins"],
    "ci/cd": ["ci/cd", "ci ?cd", "continuous (?:integration|delivery|deployment)"],
    "prometheus": ["prometheus"], "grafana": ["grafana"], "datadog": ["datadog"], "elk": ["elk", "elasticsearch", "kibana", "opensearch"],
    "loki": ["loki"], "opentelemetry": ["opentelemetry", "otel"], "observability": ["observability"],
    "vault": ["vault"], "packer": ["packer"], "cloudformation": ["cloudformation"], "pulumi": ["pulumi"],
    "istio": ["istio", "service mesh", "linkerd"], "nginx": ["nginx"], "kafka": ["kafka"], "redis": ["redis"],
    "postgresql": ["postgres(?:ql)?"], "mysql": ["mysql", "mariadb"], "mongodb": ["mongodb"],
    "networking": ["networking", "tcp/ip", "vpc", "dns", "load balanc\\w*"], "security": ["devsecops", "security", "iam", "soc ?2"],
    "openstack": ["openstack"], "vmware": ["vmware", "vsphere"], "serverless": ["serverless", "lambda"],
    "sql": ["sql"], "java": ["java(?!script)"], "node.js": ["node\\.?js"], "rust": ["rust"],
    "sre practices": ["slos?", "slis?", "incident management", "on-call"],
}
PROJECT_IDEAS = {
    "terraform": "Provision a VPC + managed Kubernetes cluster with Terraform modules and remote state.",
    "kubernetes": "Deploy a 3-service app on a local k3s/kind cluster with Helm, probes and autoscaling.",
    "aws": "Host a static site + API on AWS (S3, CloudFront, Lambda or ECS) entirely with IaC.",
    "gcp": "Deploy a container to Cloud Run with Cloud Build CI and a custom domain.",
    "azure": "Deploy an app to AKS or App Service with Azure DevOps or GitHub Actions.",
    "ansible": "Write Ansible roles that harden and configure a fresh Ubuntu server (users, SSH, firewall, nginx).",
    "helm": "Package your own app as a Helm chart with values for dev and prod.",
    "argocd": "Set up GitOps: Argo CD syncing a Kubernetes app from a Git repo, with a promotion flow.",
    "prometheus": "Add Prometheus metrics + alert rules to an app and alert to Slack/ntfy.",
    "grafana": "Build a Grafana dashboard (latency, errors, saturation) for your own service.",
    "github actions": "CI/CD pipeline: lint, test, build image, scan, deploy on merge, with GitHub Actions.",
    "gitlab ci": "Mirror a project to GitLab and build the same pipeline with GitLab CI.",
    "python": "Write a small Python CLI that automates an ops task (backups, cleanup, cost report).",
    "go": "Write a tiny Go service or CLI (health checker) and ship it as a container.",
    "docker": "Dockerise a multi-service app with docker-compose, healthchecks and small images.",
    "datadog": "Instrument a demo app with Datadog's free trial (APM + logs) and write up the results.",
    "elk": "Centralise logs from a few containers into OpenSearch/Kibana and build a dashboard.",
    "vault": "Store app secrets in HashiCorp Vault and inject them into a Kubernetes deployment.",
    "observability": "Add logs, metrics and traces (OpenTelemetry) to a demo app and document SLOs.",
    "opentelemetry": "Trace a request across two services with OpenTelemetry and view it in Jaeger.",
    "jenkins": "Build a Jenkins pipeline (Jenkinsfile) that tests and deploys a container.",
    "ci/cd": "Show a full pipeline from commit to production with automated rollback.",
    "security": "Add image scanning (Trivy), secret scanning and least-privilege IAM to a pipeline.",
    "networking": "Document and build a small network: VPC, subnets, load balancer, DNS and TLS.",
    "linux": "Write a Linux hardening + troubleshooting runbook and automate it.",
    "sre practices": "Define SLOs/error budgets for a demo service and write an incident post-mortem.",
}


def _rx(aliases):
    return re.compile(r"(?<![\w-])(?:" + "|".join(aliases) + r")(?![\w-])", re.I)


COMPILED = {k: _rx(v) for k, v in VOCAB.items()}
ALIAS = {"k8s": "kubernetes", "ci/cd": "ci/cd", "gitlab": "gitlab ci", "postgres": "postgresql",
         "golang": "go", "elasticsearch": "elk", "opentofu": "terraform"}


def report(jobs: list[dict], cfg: dict, top: int = 12) -> dict:
    me = cfg.get("me", {})
    years = float(me.get("years_experience", 2) or 2)
    mine = {ALIAS.get(s.lower(), s.lower()) for s in cfg.get("skills", {})}
    pool = [j for j in jobs
            if j.get("where") in ("from_home", "must_move")
            and (not j.get("experience") or j["experience"]["min"] <= years + 3)]
    n = len(pool)
    if not n:
        return {"considered": 0, "have": [], "missing": []}
    counts = {k: 0 for k in VOCAB}
    for j in pool:
        hay = " ".join([j.get("title", ""), " ".join(j.get("tags", [])), j.get("_fulltext") or j.get("description", "")])
        for k, rx in COMPILED.items():
            if rx.search(hay):
                counts[k] += 1
    ranked = sorted(((k, round(100 * c / n)) for k, c in counts.items() if c), key=lambda x: -x[1])
    have = [{"skill": k, "pct": p} for k, p in ranked if k in mine][:top]
    missing = [{"skill": k, "pct": p, "project_idea": PROJECT_IDEAS.get(k, "")} for k, p in ranked if k not in mine][:top]
    return {"considered": n, "have": have, "missing": missing}
