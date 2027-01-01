import { currentToken, endSession } from "@/lib/session";

type RequestOptions = {
  url: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: string;
  formData?: FormData;
  headers?: Record<string, string>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function request<T = any>({ url, method, body, formData, headers = {} }: RequestOptions): Promise<T> {
  const token = currentToken();

  const reqHeaders: Record<string, string> = { ...headers };

  if (token) {
    reqHeaders["Authorization"] = `${token.tokenType} ${token.accessToken}`;
  }

  // Only set Content-Type for plain string bodies; let the browser set it for FormData (needs boundary)
  if (body !== undefined && !formData && !reqHeaders["Content-Type"]) {
    reqHeaders["Content-Type"] = "application/json";
  }

  const res = await fetch(url, { method, headers: reqHeaders, body: formData ?? body });

  // A 401 means the session expired only if we sent a token. Without one (logging in with a wrong
  // password, for example) it is an ordinary error for the caller to show: redirecting here used
  // to reload the login page and say "your session expired" instead of "wrong password".
  if (res.status === 401 && token) {
    // Unless this tab has a newer one by now, from logging in again.
    if (currentToken() === token) endSession({ expired: true });
    throw { status: 401, err: { detail: "Unauthorized" } };
  }

  let data: unknown;
  const contentType = res.headers.get("content-type");
  // The APIs say "application/json" on their 204 answers too, which have nothing to read.
  if (res.status === 204) {
    data = undefined;
  } else if (contentType?.includes("application/json")) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  if (!res.ok) {
    throw { status: res.status, err: data };
  }

  return data as T;
}
