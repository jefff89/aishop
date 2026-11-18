# Shop AI — Production Deployment Documentation

## 1. Project Overview

This document describes the production deployment setup for **Shop AI**, a monorepo application deployed on a ParsPack VPS using Docker Compose and GitHub Actions.

The deployment process is automated through a GitHub Actions self-hosted runner installed directly on the production VPS.

### Technology stack

| Component         | Technology                                 |
| ----------------- | ------------------------------------------ |
| Frontend          | Next.js                                    |
| Backend           | NestJS                                     |
| AI service        | Python, FastAPI, LangChain / AI components |
| Database          | PostgreSQL                                 |
| Vector database   | ChromaDB                                   |
| Containerization  | Docker and Docker Compose                  |
| Reverse proxy     | Traefik                                    |
| CI/CD             | GitHub Actions                             |
| Deployment runner | GitHub Actions self-hosted runner          |

### Repository and infrastructure

| Item                        | Value                                 |
| --------------------------- | ------------------------------------- |
| GitHub repository           | `jeff89/aishop`                       |
| Production branch           | `main`                                |
| VPS provider                | ParsPack                              |
| VPS deployment directory    | `/home/jeff/next-nest-shop`           |
| Local development directory | `/home/jeff/Documents/next-nest-shop` |
| Frontend domain             | `https://supernovai.ir`               |
| API domain                  | `https://api.supernovai.ir`           |

---

## 2. Initial Deployment Architecture

Initially, the deployment workflow used a GitHub-hosted runner.

The intended deployment process was:

1. A developer pushes changes to the `main` branch.
2. GitHub Actions starts a temporary Ubuntu runner.
3. The runner detects changed project files.
4. It establishes an SSH connection to the production VPS.
5. It executes deployment commands remotely.
6. The VPS pulls the latest source code and builds the Docker images.

The deployment workflow used SSH authentication through GitHub repository secrets.

The relevant secrets included:

- `VPS_SSH_KEY`
- `VPS_KNOWN_HOSTS`
- `VPS_HOST`
- `VPS_USER`

This architecture was reasonable, but the SSH connection from GitHub-hosted infrastructure to the VPS did not work reliably.

---

## 3. GitHub Actions SSH Connection Problems

### 3.1 The initial failure

The deployment job repeatedly failed while trying to establish an SSH connection to the VPS.

The error occurred during the connection phase, before the remote deployment commands could execute.

We investigated the connection using several tools.

### 3.2 Network diagnostics

**Test 1 — Local machine to VPS**

From the local Arch Linux machine:

```bash
nc -vz -w 10 185.231.115.77 22
```

Result:

```text
Connection to 185.231.115.77 22 port [tcp/ssh] succeeded!
```

This confirmed that the VPS SSH service was reachable from the local machine.

**Test 2 — GitHub-hosted runner to VPS**

The GitHub-hosted runner attempted to connect to port 22 but timed out.

The runner's public IP during one test was:

```text
52.234.47.122
```

**Test 3 — VPS SSH service**

We checked the SSH listening sockets:

```bash
sudo ss -tlnp | grep ':22'
```

The VPS was listening on port 22.

**Test 4 — Firewall checks**

We investigated:

- UFW rules
- nftables rules
- Fail2ban status
- VPS SSH service status

The user also confirmed that the ParsPack provider did not have an external firewall configured for this VPS.

**Test 5 — Packet capture**

We ran:

```bash
sudo timeout 120 tcpdump -ni any \
  'tcp dst port 22 and (tcp[tcpflags] & tcp-syn != 0)'
```

During the GitHub-hosted runner connection attempts, no matching incoming SYN packets were captured.

### 3.3 Conclusion

The evidence indicated that the SSH connection attempts from GitHub-hosted runners were not reaching the VPS.

Because:

- Local SSH connections worked.
- The VPS SSH service was listening.
- The local firewall configuration did not explain the failure.
- No matching incoming packets appeared in the VPS packet capture.

We concluded that the problem was likely somewhere along the network path between GitHub-hosted infrastructure and the VPS.

We could not establish the exact network-level cause.

Increasing SSH timeouts or changing SSH authentication would not solve a connection that never reached the VPS.

---

## 4. Migration to a Self-Hosted Runner

Instead of continuing to troubleshoot inbound SSH connectivity, we changed the deployment architecture.

We installed a GitHub Actions self-hosted runner directly on the production VPS.

This removed the requirement for GitHub-hosted runners to establish inbound SSH connections to the server.

### 4.1 Why this solved the problem

A GitHub Actions self-hosted runner initiates an outbound connection to GitHub.

GitHub then assigns jobs to that connected runner.

The runner executes deployment commands locally on the VPS.

Therefore, the deployment no longer depends on GitHub-hosted runner IP addresses being able to reach the VPS over port 22.

### 4.2 Runner installation

The runner was installed under:

```text
/home/jeff/actions-runner
```

The installed runner version was:

```text
2.338.2
```

The runner package was downloaded from the official GitHub Actions runner release:

```text
https://github.com/actions/runner/releases/download/v2.338.2/actions-runner-linux-x64-2.338.2.tar.gz
```

It was registered with the repository:

```text
https://github.com/jeff89/aishop
```

### 4.3 Running the runner as a systemd service

Rather than running the runner interactively, we installed it as a systemd service.

Commands:

```bash
sudo ./svc.sh install jeff
sudo ./svc.sh start
sudo ./svc.sh status
```

The resulting service was:

```text
actions.runner.jefff89-aishop.srv1584614601.service
```

The service was confirmed active and connected to GitHub.

Useful management commands:

Check status:

```bash
sudo systemctl status \
  actions.runner.jefff89-aishop.srv1584614601.service
```

Restart:

```bash
sudo systemctl restart \
  actions.runner.jefff89-aishop.srv1584614601.service
```

View logs:

```bash
sudo journalctl \
  -u actions.runner.jefff89-aishop.srv1584614601.service -f
```

---

## 5. Two Different SSH Connections

An important part of the new architecture is understanding that there are two different SSH relationships.

### 5.1 Old connection: GitHub Actions to VPS

Previously:

```text
GitHub-hosted runner
        |
        | SSH (port 22)
        v
Production VPS
```

This connection was removed from the deployment architecture.

The old SSH deployment key pair was:

```text
next-nest-shop-deploy
next-nest-shop-deploy.pub
```

The corresponding public key was removed from:

```text
/home/jeff/.ssh/authorized_keys
```

The old GitHub Actions secrets were also deleted:

- `VPS_SSH_KEY`
- `VPS_KNOWN_HOSTS`
- `VPS_HOST`
- `VPS_USER`

The local key pair was deleted from the Arch Linux machine.

### 5.2 Current connection: VPS to GitHub

The VPS still needs access to the private GitHub repository to pull new source code.

This connection remains:

```text
Production VPS
        |
        | SSH (outbound)
        v
GitHub repository
```

The read-only deploy key is:

```text
/home/jeff/.ssh/aishop-vps-readonly
```

The SSH configuration contains:

```sshconfig
Host github-aishop
    HostName github.com
    User git
    IdentityFile ~/.ssh/aishop-vps-readonly
    IdentitiesOnly yes
```

The repository remote is:

```text
git@github-aishop:jeff89/aishop.git
```

Verification commands:

```bash
ssh -T git@github-aishop

cd /home/jeff/next-nest-shop
git fetch origin
git remote -v
```

**Important:** Never delete `aishop-vps-readonly` as part of cleaning up the old GitHub Actions SSH deployment key. The new deployment process still depends on it.

---

## 6. New Deployment Architecture

The final deployment architecture is:

```text
                Developer
                    |
                    | git push origin main
                    v
             GitHub Repository
                    |
                    v
              GitHub Actions
                    |
                    | Detect changes
                    v
          GitHub-hosted runner
          (changes detection job)
                    |
                    | Assign deployment job
                    v
       Self-hosted runner on VPS
                    |
                    | git pull origin main
                    v
       /home/jeff/next-nest-shop
                    |
                    | Docker Compose build
                    v
              Docker Engine
                    |
          +---------+---------+
          |         |         |
          v         v         v
        Front      Back       AI
          |         |         |
          +---------+---------+
                    |
                    v
                PostgreSQL
                    |
                    v
             Production services
```

There are two runner environments:

- `ubuntu-latest` handles change detection.
- The VPS self-hosted runner executes the deployment.

The deployment job uses:

```yaml
runs-on: [self-hosted, Linux, X64]
```

---

## 7. Deployment Workflow

The workflow is stored in:

```text
.github/workflows/deploy.yml
```

### 7.1 Trigger conditions

The workflow runs when:

```yaml
on:
  push:
    branches:
      - main
  workflow_dispatch:
```

This means:

- A push to `main` triggers deployment.
- A manual workflow dispatch can also trigger deployment.

### 7.2 Change detection

The first job uses:

```yaml
runs-on: ubuntu-latest
```

It checks which parts of the monorepo have changed.

The detected groups are:

| Group    | Watched files                      |
| -------- | ---------------------------------- |
| Frontend | `front/**` and shared dependencies |
| Backend  | `back/**` and shared dependencies  |
| AI       | `ai/**`                            |
| Compose  | `docker-compose.yml`               |

The workflow uses `dorny/paths-filter@v3`.

### 7.3 Deployment job

The deployment job runs on the VPS:

```yaml
deploy:
  name: Deploy to VPS
  needs: changes
  runs-on: [self-hosted, Linux, X64]
  if: github.ref == 'refs/heads/main'
```

The job first sets environment variables based on the change-detection outputs.

For a manual deployment, all application services and the Compose configuration are treated as changed.

### 7.4 Pulling source code

The runner executes:

```bash
cd /home/jeff/next-nest-shop

git pull --ff-only origin main
```

This is an important detail.

The runner does not check out the source code into a separate GitHub-hosted workspace for building.

Instead, it updates the existing production repository checkout on the VPS.

The VPS directory becomes the source of the Docker builds.

### 7.5 Building and restarting services

If the Compose configuration changes:

```bash
docker compose --env-file .env -f docker-compose.yml \
  up -d --build postgres traefik ai back front
```

Otherwise, only affected application services are rebuilt.

AI:

```bash
docker compose --env-file .env -f docker-compose.yml \
  up -d --build --no-deps ai
```

Backend:

```bash
docker compose --env-file .env -f docker-compose.yml \
  up -d --build --no-deps back
```

Frontend:

```bash
docker compose --env-file .env -f docker-compose.yml \
  up -d --build --no-deps front
```

If no relevant application changes are detected, the workflow skips rebuilding.

At the end, the workflow displays the current service status:

```bash
docker compose --env-file .env -f docker-compose.yml ps
```

### 7.6 Manual deployment

A manual deployment is available from:

```text
GitHub → Actions → Deploy Shop AI → Run workflow
```

The workflow sets all four change flags to `true`, forcing a rebuild of all application services and applying the Compose configuration.

---

## 8. How Docker Builds Work

The self-hosted runner executes commands directly on the VPS.

The deployment process is:

1. The runner receives a deployment job.
2. It changes to `/home/jeff/next-nest-shop`.
3. It pulls the latest commit from GitHub.
4. Docker Compose reads the production Compose file.
5. Docker builds the required images using the VPS-local source files.
6. Docker recreates or updates the necessary containers.
7. The workflow reports the service status.

The distinction is important:

**GitHub stores the source code; the VPS performs the actual Docker builds and runs the production containers.**

The workflow does not download prebuilt Docker images from GitHub Container Registry.

---

## 9. Persistent Data and Production Safety

The production Compose setup uses named Docker volumes.

These volumes must be preserved during normal application deployments.

| Volume             | Purpose                  |
| ------------------ | ------------------------ |
| `postgres-data`    | PostgreSQL database      |
| `ai-data`          | ChromaDB persistent data |
| `model-cache`      | AI model/cache data      |
| `letsencrypt-data` | Traefik TLS certificates |

The PostgreSQL database was restored from the local `shop.dump` backup.

The ChromaDB data was also transferred to the VPS, including the collections:

- `shop_knowledge`
- `product_images`

### Important deployment safety rules

Normal deployments must not:

- Run database seed scripts automatically.
- Run AI ingestion scripts automatically.
- Delete Docker named volumes.
- Execute `docker compose down -v`.
- Overwrite the production `.env`.
- Delete PostgreSQL or ChromaDB data.

The deployment workflow intentionally does not run the one-shot `seed` or `ai-ingest` services.

Database migrations, seed operations, and AI re-indexing should be handled as separate, deliberate operations.

---

## 10. Production Verification

After the first successful self-hosted deployment, we verified the deployment.

### GitHub Actions

The deployment workflow completed successfully.

### VPS containers

Command:

```bash
docker compose --env-file .env -f docker-compose.yml ps
```

Observed services:

| Service    | Status       |
| ---------- | ------------ |
| AI         | Up           |
| Backend    | Up           |
| Frontend   | Up           |
| PostgreSQL | Up (healthy) |
| Traefik    | Up           |

### Frontend

Request:

```bash
curl -I https://supernovai.ir
```

Result:

```text
HTTP/2 200
```

### API

Request:

```bash
curl -I https://api.supernovai.ir
```

Result:

```text
HTTP/2 404
```

This request targeted the API root (`/`). A 404 there does not necessarily indicate an API failure because the NestJS application may not define a root route. A known API endpoint should be used for functional verification.

### Git synchronization

The VPS repository was verified at:

```text
543f442 ci: deploy using self-hosted runner
```

This confirmed that the deployment checkout had pulled the workflow update.

---

## 11. Security Considerations

A self-hosted runner on a production VPS is powerful.

In this setup, the runner runs as the `jeff` user, who belongs to the Docker group.

Membership in the Docker group effectively provides root-equivalent control over the host.

Therefore:

1. Restrict write access to the GitHub repository.
2. Protect the `main` branch with branch protection or rulesets.
3. Require reviews for changes to deployment workflows.
4. Never execute untrusted pull-request workflows on this runner.
5. Keep the VPS-to-GitHub deploy key read-only.
6. Never commit `.env` files, private keys, or credentials.
7. Keep the runner and VPS operating system updated.
8. Monitor runner logs and deployment activity.

For stronger isolation in the future, consider running the GitHub Actions runner under a dedicated account with narrowly scoped deployment permissions, rather than granting it broad Docker access.

---

## 12. Useful Maintenance Commands

### Check deployment containers

```bash
cd /home/jeff/next-nest-shop

docker compose --env-file .env -f docker-compose.yml ps
```

### View logs

Backend:

```bash
docker compose logs -f back
```

Frontend:

```bash
docker compose logs -f front
```

AI:

```bash
docker compose logs -f ai
```

PostgreSQL:

```bash
docker compose logs -f postgres
```

Traefik:

```bash
docker compose logs -f traefik
```

### Check runner service

```bash
sudo systemctl status \
  actions.runner.jefff89-aishop.srv1584614601.service
```

### Check runner logs

```bash
sudo journalctl \
  -u actions.runner.jefff89-aishop.srv1584614601.service -f
```

### Verify GitHub repository access

```bash
ssh -T git@github-aishop

cd /home/jeff/next-nest-shop
git fetch origin
```

### Verify production endpoints

```bash
curl -I https://supernovai.ir
curl -I https://api.supernovai.ir
```

---

## 13. Final Architecture Summary

The final production deployment architecture is:

- GitHub is the source-code repository.
- GitHub Actions detects changed files.
- A self-hosted runner on the VPS executes deployment jobs.
- The VPS pulls source code using its read-only GitHub SSH deploy key.
- Docker Compose builds images from the VPS-local source directory.
- Docker runs the frontend, backend, AI, PostgreSQL, and Traefik services.
- Named volumes preserve production database, vector-store, model-cache, and certificate data.

### Main architectural improvement

The migration eliminated the dependency on inbound SSH connections from GitHub-hosted runners.

The VPS now initiates its own connection to GitHub and performs deployment locally.

This provides a simpler network architecture and avoids the specific connectivity problem encountered with the original GitHub-hosted runner approach.

**Deployment flow:**

`Git push → GitHub Actions → VPS self-hosted runner → Git pull → Docker build → Production containers`
