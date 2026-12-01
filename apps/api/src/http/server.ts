import Fastify from "fastify";
import { ZodError } from "zod";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
export function server() {
  const app = Fastify({ bodyLimit: 3500000, logger: false });
  app.addHook("onRequest", async (_req, reply) => {
    reply.header("Cache-Control", "no-store");
    reply.header("X-Content-Type-Options", "nosniff");
  });
  app.setErrorHandler((error: Error, req, reply) => {
    if (error instanceof ZodError)
      return reply
        .code(400)
        .send({
          error: error.issues[0].path.join(".") + " " + error.issues[0].message,
        });
    if (error instanceof ShopError)
      return reply.code(error.statusCode).send({ error: error.message });
    if (
      "statusCode" in error &&
      typeof error.statusCode === "number" &&
      error.statusCode < 500
    )
      return reply.code(error.statusCode).send({ error: "Invalid request." });
    console.error(req.method, req.url.split("?")[0], error.name, error.message);
    return reply
      .code(503)
      .send({
        error:
          "Local service unavailable. Check the service terminal and retry.",
      });
  });
  return app;
}
