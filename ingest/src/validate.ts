import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import schema from "../../contracts/queue-message.v1.schema.json" with { type: "json" };
import type { QueueMessage } from "./message.js";

type ValidationResult =
  { ok: true; message: QueueMessage } | { ok: false; errors: string };

const ajv = new Ajv2020({ allErrors: true });
const addFormats = addFormatsModule.default;
addFormats(ajv);

const validate = ajv.compile<QueueMessage>(schema);

export function validateMessage(msg: unknown): ValidationResult {
  if (validate(msg)) return { ok: true, message: msg };
  return { ok: false, errors: ajv.errorsText(validate.errors) };
}
