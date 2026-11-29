export type Route = [URLPattern, RequestHandler];
export type RequestHandler = (request: Request) => Response | Promise<Response>;
