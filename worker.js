export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/upload") {
      return new Response("Upload API ready");
    }

    return env.ASSETS.fetch(request);
  }
};
