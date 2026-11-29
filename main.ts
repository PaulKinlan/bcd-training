import { join } from "https://deno.land/std@0.152.0/path/mod.ts";
import { contentType } from "https://deno.land/std@0.152.0/media_types/mod.ts";

// @deno-types="./types/bcd-module.d.ts"
import bcd from "https://esm.sh/@mdn/browser-compat-data@5.6.35";

import index from "./src/routes/index.ts";
import feature from "./src/routes/feature.ts";
import sitemap from "./src/routes/sitemap.ts";

import { CompatData } from "./src/types.d.ts";
import { Route } from "./types/types.d.ts";
// Init

const mutableBcd = bcd as Partial<CompatData>;
delete mutableBcd.webextensions;
delete mutableBcd.webdriver;
delete mutableBcd.svg;
delete mutableBcd.mathml;

class StaticFileHandler {
  #basePath = "";

  constructor(base: string) {
    this.#basePath = base;
  }

  handler(request: Request): Promise<Response> | Response {
    const pathname = new URL(request.url).pathname;
    const extension = pathname.substr(pathname.lastIndexOf("."));
    const resolvedPathname = (pathname == "" || pathname == "/")
      ? "/index.html"
      : pathname;
    const path = join(Deno.cwd(), this.#basePath, resolvedPathname);
    const file: Promise<Response> = Deno.readFile(path)
      .then((data): Response =>
        new Response(data, {
          status: 200,
          headers: { "content-type": contentType(extension) ?? "application/octet-stream" },
        })
      ) // Need to think about content tyoes.
      .catch((_): Response => new Response("Not found", { status: 404 }));

    return file;
  }

  get pattern(): URLPattern {
    return new URLPattern({ pathname: "*" });
  }
}

export function createHandler(data: CompatData): (req: Request) => Response | Promise<Response> {
  const staticFiles = new StaticFileHandler("static");

  const routes: Array<Route> = [
    [
      new URLPattern({ pathname: "/" }),
      (request) => {
        return index(request, data);
      },
    ],
    [
      new URLPattern({ pathname: "/sitemap.xml" }),
      (request) => {
        return sitemap(request, data);
      }
    ],
    [
      new URLPattern({ pathname: "/feature" }),
      (request) => {
        return feature(request, data);
      }
    ],
    // Fall through.
    [
      staticFiles.pattern,
      staticFiles.handler.bind(staticFiles),
    ],
  ];

  return (req: Request) => {
    const url = req.url;
    let response: Response | Promise<Response> = new Response("Not found", { status: 404 });

    for (const [pattern, handler] of routes) {
      const patternResult = pattern.exec(url);
      if (patternResult != null) {
        // Find the first matching route.
        response = handler(req);
        break;
      }
    }

    return response;
  };
}

if (import.meta.main) {
  Deno.serve(createHandler(bcd));
}
