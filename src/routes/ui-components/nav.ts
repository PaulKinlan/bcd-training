import template from "../../flora.ts";

export default function renderBrowsers(): Promise<ReadableStream<Uint8Array>> {
  return template`<nav>
  <ol>
      <li><a href="/">Home</a></li>
  </ol>
</nav>`;
}
