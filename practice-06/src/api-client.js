export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

const ALLOWED_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string" || baseUrl.trim() === "") {
    throw new TypeError("baseUrl должен быть непустой строкой с абсолютным URL.");
  }

  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть корректным абсолютным URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new TypeError("Для baseUrl разрешены только схемы http и https.");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new TypeError("baseUrl не должен содержать query-параметры или hash.");
  }

  return baseUrl.trim().replace(/\/+$/, "");
}

function validateTimeout(timeoutMs, label = "timeoutMs") {
  if (
    !Number.isSafeInteger(timeoutMs)
    || timeoutMs <= 0
    || timeoutMs > 2 ** 32 - 1
  ) {
    throw new TypeError(`${label} должен быть положительным целым числом миллисекунд.`);
  }
}

// Соединяет абсолютный baseUrl, относительный путь и query-параметры.
// false и 0 сохраняются; пропускаются только undefined, null и пустая строка.
export function buildUrl(baseUrl, path, query = {}) {
  const normalizedBase = validateBaseUrl(baseUrl);

  if (typeof path !== "string" || path.trim() === "") {
    throw new TypeError("path должен быть непустой относительной строкой.");
  }

  const normalizedPath = path.trim();
  if (
    /^[a-z][a-z\d+.-]*:/i.test(normalizedPath)
    || normalizedPath.startsWith("//")
    || normalizedPath.includes("?")
    || normalizedPath.includes("#")
  ) {
    throw new TypeError("path должен содержать только относительный путь без query и hash.");
  }

  if (!isPlainObject(query)) {
    throw new TypeError("query должен быть обычным объектом.");
  }

  const relativePath = normalizedPath.replace(/^\/+/, "");
  const url = new URL(`${normalizedBase}/${relativePath}`);

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (["object", "function", "symbol"].includes(typeof value)) {
      throw new TypeError(`Значение query-параметра "${key}" должно быть примитивным.`);
    }
    url.searchParams.set(key, String(value));
  }

  return url.toString();
}

function makeAbortError(kind, url, cause) {
  if (kind === "timeout") {
    return new ApiError("Превышено время ожидания ответа сервера.", {
      kind,
      url,
      cause,
    });
  }

  return new ApiError("Запрос был отменён вызывающим кодом.", {
    kind: "aborted",
    url,
    cause,
  });
}

function getHttpError(response, url, payload) {
  const apiError = payload && typeof payload === "object" ? payload.error : null;
  const message = typeof apiError?.message === "string" && apiError.message.trim() !== ""
    ? apiError.message
    : `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`;

  return new ApiError(message, {
    kind: "http",
    status: response.status,
    code: typeof apiError?.code === "string" ? apiError.code : null,
    details: apiError && Object.hasOwn(apiError, "details") ? apiError.details : null,
    url,
  });
}

// Общий HTTP-клиент. Предметные маршруты находятся в task-api.js.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  const normalizedBaseUrl = validateBaseUrl(baseUrl);

  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }
  validateTimeout(timeoutMs);

  async function requestJson(path, options = {}) {
    if (!isPlainObject(options)) {
      throw new TypeError("Параметры requestJson должны быть обычным объектом.");
    }

    const {
      method: requestedMethod = "GET",
      query = {},
      body,
      signal: externalSignal,
      timeoutMs: requestTimeoutMs = timeoutMs,
    } = options;

    if (typeof requestedMethod !== "string" || requestedMethod.trim() === "") {
      throw new TypeError("method должен быть строкой с HTTP-методом.");
    }
    const method = requestedMethod.trim().toUpperCase();
    if (!ALLOWED_METHODS.has(method)) {
      throw new TypeError("Поддерживаются только GET, POST, PATCH и DELETE.");
    }
    if (method === "GET" && body !== undefined) {
      throw new TypeError("GET-запрос не может содержать body.");
    }

    validateTimeout(requestTimeoutMs, "requestJson.timeoutMs");
    if (
      externalSignal !== undefined
      && externalSignal !== null
      && !(externalSignal instanceof AbortSignal)
    ) {
      throw new TypeError("signal должен быть экземпляром AbortSignal.");
    }

    const url = buildUrl(normalizedBaseUrl, path, query);
    const timeoutSignal = AbortSignal.timeout(requestTimeoutMs);
    const combinedSignal = externalSignal
      ? AbortSignal.any([externalSignal, timeoutSignal])
      : timeoutSignal;

    const headers = new Headers({ Accept: "application/json" });
    const requestOptions = {
      method,
      headers,
      signal: combinedSignal,
    };

    if (body !== undefined) {
      let serializedBody;
      try {
        serializedBody = JSON.stringify(body);
      } catch (cause) {
        throw new TypeError("Не удалось преобразовать body в JSON.", { cause });
      }
      if (serializedBody === undefined) {
        throw new TypeError("body должен сериализоваться в JSON.");
      }
      headers.set("Content-Type", "application/json");
      requestOptions.body = serializedBody;
    }

    let response;
    try {
      if (externalSignal?.aborted) {
        throw externalSignal.reason ?? new DOMException("Aborted", "AbortError");
      }
      response = await fetchFn(url, requestOptions);
    } catch (cause) {
      if (timeoutSignal.aborted) {
        throw makeAbortError("timeout", url, cause);
      }
      if (externalSignal?.aborted) {
        throw makeAbortError("aborted", url, cause);
      }
      throw new ApiError("Не удалось получить ответ от сервера.", {
        kind: "network",
        url,
        cause,
      });
    }

    if (!(response instanceof Response)) {
      throw new ApiError("Сервер вернул значение вместо объекта Response.", {
        kind: "invalid-response",
        url,
      });
    }

    // Статус HTTP важнее Content-Type ошибочного ответа.
    if (!response.ok) {
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        // Сохраняем статус даже при пустом или повреждённом теле ошибки.
      }
      throw getHttpError(response, url, payload);
    }

    // 204 No Content не имеет JSON-тела.
    if (response.status === 204) return null;

    const contentType = response.headers.get("content-type") ?? "";
    const isJson = /^application\/(?:[\w.+-]+\+)?json(?:\s*;|$)/i.test(contentType);
    if (!isJson) {
      throw new ApiError("Ожидался ответ с Content-Type application/json.", {
        kind: "invalid-response",
        url,
      });
    }

    try {
      return await response.json();
    } catch (cause) {
      throw new ApiError("Не удалось разобрать JSON в ответе сервера.", {
        kind: "invalid-response",
        url,
        cause,
      });
    }
  }

  return { requestJson };
}
