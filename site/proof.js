import { solve } from "./wikitext.js";

addEventListener("message", async ({ data }) => {
  const nonce = await solve(data, tries => postMessage({ tries }));
  postMessage({ nonce });
});
