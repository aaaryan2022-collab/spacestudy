import { z } from "zod";

export const UserIdSchema = z.string().uuid();