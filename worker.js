const OWNER = "permis200017-maker";
const REPO = "SiB-walls";
const BRANCH = "main";

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function safeName(value) {
  return String(value || "wallpaper")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50) || "wallpaper";
}

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/upload") {
      if (request.method !== "POST") {
        return response({ error: "POST required" }, 405);
      }

      const provided = (request.headers.get("X-Admin-Password") || "").trim();
const expected = (env.ADMIN_PASSWORD || "").trim();

if (!expected || provided !== expected) {
  return response({
    error: "Wrong password",
    hasEnvPassword: Boolean(env.ADMIN_PASSWORD),
    envLen: expected.length,
    sentLen: provided.length
  }, 401);
}


      if (!env.GITHUB_TOKEN) {
        return response({ error: "Upload setup incomplete" }, 500);
      }

      try {
        const form = await request.formData();
        const file = form.get("file");
        const title = safeName(form.get("title"));
        const category = safeName(form.get("category"));

        if (!file || typeof file.arrayBuffer !== "function") {
          return response({ error: "Select an image" }, 400);
        }

        const allowed = [
          "image/jpeg",
          "image/png",
          "image/webp"
        ];

        if (!allowed.includes(file.type)) {
          return response({ error: "Use JPG, PNG or WebP" }, 400);
        }

        if (file.size > 5 * 1024 * 1024) {
          return response({ error: "Maximum file size is 5 MB" }, 400);
        }

        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        }[file.type];

        const filename =
          `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${category}-${title}.${extension}`;

        const bytes = new Uint8Array(await file.arrayBuffer());
        const content = toBase64(bytes);

        const githubURL =
          `https://api.github.com/repos/${OWNER}/${REPO}/contents/images/${filename}`;

        const result = await fetch(githubURL, {
          method: "PUT",
          headers: {
            "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: `Add wallpaper: ${filename}`,
            content,
            branch: BRANCH
          })
        });

        const data = await result.json();

        if (!result.ok) {
          return response({
            error: "GitHub upload failed",
            details: data.message || "Unknown error"
          }, 502);
        }

        return response({
          success: true,
          filename,
          imageUrl: data.content.download_url
        });
      } catch (error) {
        return response({ error: "Upload failed" }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
