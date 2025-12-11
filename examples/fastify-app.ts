import Fastify from "fastify";
import { Warden } from "../src/index";

const start = async () => {
  const fastify = Fastify({ logger: false });

  const warden = new Warden();

  warden.registerFastify(fastify);

  fastify.get("/", async (request, reply) => {
    warden.info("Home visited (Fastify)", { ip: request.ip });
    return { message: "Hello! Warden running on native Fastify" };
  });

  fastify.post("/data", async (request, reply) => {
    warden.info("Receiving sensitive data", request.body);

    return {
      status: "received",
      message: "check dashboard",
      received_data: request.body,
    };
  });

  fastify.get("/error", async (request, reply) => {
    try {
      throw new Error("Simulated error in Fastify");
    } catch (err) {
      warden.error("Captured error", err);
      reply.code(500).send({ error: "Something went wrong" });
    }
  });

  try {
    await fastify.listen({ port: 3001 });
    console.log("Fastify server running at http://localhost:3001");
    console.log("Dashboard running at http://localhost:3001/warden");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

start();
