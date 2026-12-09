import { handle } from "../server/app";
import type { Env } from "../server/env";

export const onRequest = (context: { request: Request; env: Env }) => handle(context.request, context.env);
