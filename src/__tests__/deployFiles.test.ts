import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");
const find = (text: string, pattern: RegExp) => text.match(pattern)?.[1];

// A mistake in these files only shows when deploying, and takes the whole site down.
describe("files for the deploy", () => {
  const workflow = read(".github/workflows/google.yml");
  const deployment = read("kubernetes/deployments/web.yaml");

  it("deploy the image that the workflow publishes", () => {
    // `kustomize edit set image` only replaces an image that has exactly the same name.
    const published = `${find(workflow, /REGISTRY_HOSTNAME: (\S+)/)}/rpl2-fiuba/${find(workflow, /\bIMAGE: (\S+)/)}`;
    expect(find(deployment, /image: ([^\s:]+)/)).toBe(published);
  });

  it("use the same port in the image, the deployment, its probe and the service", () => {
    const port = find(read("Dockerfile"), /CMD .*"-p", "(\d+)"/);
    expect(port).toBeDefined();
    expect(find(deployment, /containerPort: (\d+)/)).toBe(port);
    expect(find(deployment, /readinessProbe:[\s\S]*?port: (\d+)/)).toBe(port);
    expect(find(read("kubernetes/services/web.yaml"), /targetPort: (\d+)/)).toBe(port);
  });

  it("keep connections open for longer than the load balancer", () => {
    expect(Number(find(read("Dockerfile"), /"--keepAliveTimeout", "(\d+)"/))).toBeGreaterThan(600_000);
  });

  it("include next.config.mjs in the image, which the server also reads when it starts", () => {
    expect(read("Dockerfile").split("# Stage 2")[1]).toContain("next.config.mjs");
  });

  it("pass the Cloudinary upload preset to the build, which writes it in the pages", () => {
    const name = "NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET";
    expect(read("src/services/cloudinaryService.ts")).toContain(name);
    expect(workflow).toContain(`--build-arg ${name}=`);
    expect(read("Dockerfile").split("# Stage 2")[0]).toMatch(new RegExp(`ARG ${name}[\\s\\S]*ENV ${name}[\\s\\S]*npm run build`));
    expect(read(".env.production")).toMatch(/^NEXT_PUBLIC_CLOUDINARY_URL=https:/m);
  });

  it("give the load balancer the same patience as the server", () => {
    const seconds = Number(find(read("kubernetes/services/backend-config.yaml"), /timeoutSec: (\d+)/));
    const proxy = Number(find(read("next.config.mjs"), /proxyTimeout: ([\d_]+)/)?.replace("_", ""));
    expect(proxy).toBe(seconds * 1000);
    expect(read("kubernetes/kustomization.yml")).toContain("services/backend-config.yaml");
    expect(find(read("kubernetes/services/web.yaml"), /backend-config: '\{"default": "(\w+)"\}'/)).toBe("webapp");
  });
});
