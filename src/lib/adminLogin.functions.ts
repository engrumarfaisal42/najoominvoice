import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createAdminSession } from "./adminLogin.server";

const InputSchema = z.object({
  username: z.string().max(200),
  password: z.string().max(200),
});

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => createAdminSession(data.username, data.password));
