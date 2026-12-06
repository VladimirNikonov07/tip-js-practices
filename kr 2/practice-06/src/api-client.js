export class ApiError extends Error {
  constructor(message, { kind, status = null, code = null, details = null, url = null, cause } = {}) {
    super(message, { cause });
    Object.assign(this, { name: "ApiError", kind, status, code, details, url });
  }
}

export function buildUrl(baseUrl, path, query = {}) {
  const base = new URL(baseUrl);
  if (base.search || base.hash || !["http:", "https:"].includes(base.protocol)) throw new TypeError("Требуется адрес HTTP API.");
  const url = new URL(base.href.replace(/\/+$/, "") + "/" + path.replace(/^\/+/, ""));
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  return url;
}

export function createApiClient({ baseUrl, fetchFn = globalThis.fetch, timeoutMs = 2000 } = {}) {
  buildUrl(baseUrl, "");
  if (typeof fetchFn !== "function" || !Number.isSafeInteger(timeoutMs) || timeoutMs <= 0)
    throw new TypeError("Проверьте параметры HTTP-клиента.");

  async function requestJson(path, options = {}) {
    const { query, method: rawMethod = "GET", body, signal, timeoutMs: limit = timeoutMs } = options;
    const method = String(rawMethod).toUpperCase();
    if (!["GET", "POST", "PATCH", "DELETE"].includes(method) || (method === "GET" && body !== undefined))
      throw new TypeError("Недопустимый метод или тело запроса.");
    if (!Number.isSafeInteger(limit) || limit <= 0) throw new TypeError("Неверный тайм-аут.");
    const url = buildUrl(baseUrl, path, query).href;
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => { timedOut = true; abort(); }, limit);
    try {
      if (controller.signal.aborted) throw new Error("Запрос отменён.");
      const headers = { Accept: "application/json" };
      const init = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      const response = await fetchFn(url, init);
      if (!response || typeof response.json !== "function" || typeof response.headers?.get !== "function")
        throw new ApiError("Получен неверный HTTP-ответ.", { kind: "invalid-response", url });
      if (!response.ok) {
        const info = await response.json().catch(() => null);
        const detail = info?.error;
        throw new ApiError(detail?.message || "Ошибка HTTP " + response.status, {
          kind: "http", status: response.status, code: detail?.code, details: detail?.details, url,
        });
      }
      if (response.status === 204) return null;
      if (!/^(?:application\/json|application\/[\w.+-]+\+json)\b/i.test(response.headers.get("content-type") ?? ""))
        throw new ApiError("Ожидался ответ JSON.", { kind: "invalid-response", url });
      try { return await response.json(); }
      catch (cause) {
        if (controller.signal.aborted) throw cause;
        throw new ApiError("Некорректный JSON.", { kind: "invalid-response", url, cause });
      }
    } catch (cause) {
      if (cause instanceof ApiError) throw cause;
      if (timedOut) throw new ApiError("Истекло время ожидания.", { kind: "timeout", url, cause });
      if (signal?.aborted) throw new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
      throw new ApiError("Не удалось соединиться с API.", { kind: "network", url, cause });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }
  return { requestJson };
}
