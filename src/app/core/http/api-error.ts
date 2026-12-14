/*
 * What a failed request means to the user. The API answers errors with ErrorModel
 * (shared/handlers/ErrorModel.java): { httpStatus, timestamp, message, details, errorList }.
 *
 * Its `message` is for developers ("Product not found with id: 64f…", in English), so it is never shown:
 * the screen says what it was doing and the status says why it failed. `errorList` is different: one entry
 * per refused field, written by Bean Validation in the language of the browser (Accept-Language), so it
 * goes next to the field.
 */

/** Message per field name, as the API names them (the DTO's fields). */
export type FieldErrors = Record<string, string>;

export interface ApiError {
  /** 0 when there was no answer at all; undefined when it was not an HTTP error. */
  status?: number;
  /** The API's own message: for logs and debugging, not for the screen. */
  message?: string;
  fieldErrors: FieldErrors;
}

/** Reasons that only make sense for one request, e.g. what a 409 means there. */
export type ReasonsByStatus = Partial<Record<number, string>>;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * Reads an HttpErrorResponse. Nothing in the body is taken for granted: a proxy answers 502 with HTML, and
 * with status 0 the body is the browser's ProgressEvent.
 */
export function toApiError(error: unknown): ApiError {
  const { status, error: body } = isObject(error) ? error : ({} as Record<string, unknown>);
  const model = isObject(body) ? body : {};
  return {
    status: typeof status === 'number' ? status : undefined,
    message: typeof model['message'] === 'string' ? model['message'] : undefined,
    fieldErrors: toFieldErrors(model['errorList'])
  };
}

function toFieldErrors(errorList: unknown): FieldErrors {
  const errors: FieldErrors = {};
  for (const entry of Array.isArray(errorList) ? errorList : []) {
    // a field that breaks two rules comes twice: the first is enough to start fixing it
    if (isObject(entry) && typeof entry['field'] === 'string' && !(entry['field'] in errors)) {
      errors[entry['field']] = typeof entry['message'] === 'string' ? entry['message'] : 'Valor inválido';
    }
  }
  return errors;
}

/** Why it failed, in the user's words. `byStatus` wins: the screen knows more about its own request. */
export function errorReason(error: unknown, byStatus: ReasonsByStatus = {}): string {
  const { status, fieldErrors } = toApiError(error);
  const specific = status === undefined ? undefined : byStatus[status];
  if (specific) {
    return specific;
  }
  if (Object.keys(fieldErrors).length > 0) {
    return 'Confira os dados informados.';
  }
  switch (status) {
    // the browser could not reach the API at all: down, offline or blocked by CORS (B17)
    case 0:
      return 'Sem conexão com o servidor. Tente novamente em instantes.';
    case 400:
    case 422:
      return 'O servidor recusou os dados informados.';
    case 403:
      return 'Você não tem permissão para esta operação.';
    case 404:
      return 'O item não foi encontrado; ele pode ter sido removido.';
    case 409:
      return 'Os dados mudaram ou já existem. Atualize a página e confira.';
  }
  return status !== undefined && status >= 500
    ? 'O servidor encontrou um erro. Tente novamente.'
    : 'Tente novamente em instantes.';
}

/** What was being done (no final period), then why it failed: "Não foi possível salvar. Sem conexão…" */
export function errorMessage(context: string, error: unknown, byStatus?: ReasonsByStatus): string {
  return `${context}. ${errorReason(error, byStatus)}`;
}
