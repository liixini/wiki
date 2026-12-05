import { fromEnv } from "./config.mjs";
import { postbox } from "./server.mjs";

let config;
try {
  config = fromEnv(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const { server, sweep, tidy } = postbox(config);
await tidy();
setInterval(sweep, config.sweepEvery).unref();
server.listen(config.port, () => config.log(`postbox: listening on ${config.port}, ${config.proxies.length} trusted proxies${config.paused ? ", paused" : ""}`));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
