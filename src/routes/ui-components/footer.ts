import template from "../../flora.ts";
import { MetaBlock } from "../../types.d.ts";

export default function renderFooter(__meta: MetaBlock): Promise<ReadableStream<Uint8Array>> {
  return template`<footer><p>Created by <a href="https://paul.kinlan.me">Paul Kinlan</a>. Using <a href="https://github.com/mdn/browser-compat-data">BCD</a> version: ${__meta.version}, updated on ${__meta.timestamp}</p></footer>`;
}
